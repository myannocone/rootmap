import UIKit
import WebKit
import Capacitor

@objc(EspnLoginPlugin)
public class EspnLoginPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EspnLoginPlugin"
    public let jsName = "EspnLogin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "login", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearSession", returnType: CAPPluginReturnPromise)
    ]

    @objc func login(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController else {
                call.reject("ESPN sign-in could not open.")
                return
            }
            let sheet = EspnLoginSheet()
            sheet.onFinish = { result in
                call.resolve(result)
            }
            sheet.onCancel = {
                call.reject("ESPN sign-in was cancelled.")
            }
            let nav = UINavigationController(rootViewController: sheet)
            nav.modalPresentationStyle = .pageSheet
            presenter.present(nav, animated: true)
        }
    }

    @objc func clearSession(_ call: CAPPluginCall) {
        deleteEspnSessionCookies(from: WKWebsiteDataStore.default().httpCookieStore) {
            call.resolve(["cleared": true])
        }
    }
}

private func isEspnSessionCookie(_ cookie: HTTPCookie) -> Bool {
    let name = cookie.name.lowercased()
    guard name == "swid" || name == "espn_s2" else { return false }
    let domain = cookie.domain.lowercased()
    return domain.contains("espn.com") || domain.contains("go.com") || domain.contains("disney.com")
}

private func deleteEspnSessionCookies(from store: WKHTTPCookieStore, completion: @escaping () -> Void) {
    store.getAllCookies { cookies in
        let session = cookies.filter(isEspnSessionCookie)
        let group = DispatchGroup()
        for cookie in session {
            group.enter()
            store.delete(cookie) { group.leave() }
        }
        group.notify(queue: .main, execute: completion)
    }
}

final class EspnLoginSheet: UIViewController, WKNavigationDelegate, WKUIDelegate, WKHTTPCookieStoreObserver {
    var onFinish: (([String: Any]) -> Void)?
    var onCancel: (() -> Void)?

    private var webView: WKWebView!
    private var useButton: UIBarButtonItem!
    private var pollTimer: Timer?
    private var sawCookies = false
    private var finished = false
    private var autoTriggered = false
    private var seenLeagueId: String?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black	
        let cancel = UIBarButtonItem(title: "Cancel", style: .plain, target: self, action: #selector(cancelTapped))
        useButton = UIBarButtonItem(title: "Use this login", style: .done, target: self, action: #selector(useTapped))
        useButton.isEnabled = false
        navigationItem.leftBarButtonItem = cancel
        navigationItem.rightBarButtonItem = useButton
        navigationItem.title = "Sign in to ESPN"

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(webView)

        if let url = URL(string: "https://www.espn.com/login") {
            webView.load(URLRequest(url: url))
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        webView.configuration.websiteDataStore.httpCookieStore.add(self)
        pollTimer?.invalidate()
        pollTimer = Timer.scheduledTimer(withTimeInterval: 0.75, repeats: true) { [weak self] _ in
            self?.refreshCookies()
        }
        refreshCookies()
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        pollTimer?.invalidate()
        pollTimer = nil
    }

    func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
        refreshCookies()
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        noteLeague(from: navigationAction.request.url)
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        noteLeague(from: webView.url)
        refreshCookies()
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
            webView.load(URLRequest(url: url))
        }
        return nil
    }

    private func refreshCookies() {
        guard !finished else { return }
        readSession { [weak self] swid, s2 in
            DispatchQueue.main.async {
                guard let self = self, !self.finished else { return }
                let ready = !swid.isEmpty && !s2.isEmpty
                self.sawCookies = ready
                self.useButton.isEnabled = ready
                self.navigationItem.title = ready ? "ESPN connected" : "Sign in to ESPN"
                if ready && !self.autoTriggered {
                    self.autoTriggered = true
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                        self.useTapped()
                    }
                }
            }
        }
    }

    @objc private func cancelTapped() {
        guard !finished else { return }
        finished = true
        pollTimer?.invalidate()
        let cancel = onCancel
        clearEspnSession {
            self.dismiss(animated: true) {
                cancel?()
            }
        }
    }

    @objc private func useTapped() {
        guard !finished else { return }
        readSession { [weak self] swid, s2 in
            guard let self = self else { return }
            self.webView.evaluateJavaScript(
                "(function(){var ids=[];var re=/leagueId=(\\d+)/g;var html=document.documentElement.innerHTML;var m;while((m=re.exec(html))&&ids.length<12){if(ids.indexOf(m[1])===-1)ids.push(m[1]);}return ids;})();"
            ) { [weak self] value, _ in
                DispatchQueue.main.async {
                    guard let self = self, !self.finished else { return }
                    if swid.isEmpty || s2.isEmpty {
                        self.autoTriggered = false
                        self.navigationItem.title = "Finish ESPN sign-in"
                        return
                    }
                    self.finished = true
                    self.pollTimer?.invalidate()
                    let ids = value as? [String] ?? []
                    let current = self.leagueId(from: self.webView.url) ?? self.seenLeagueId
                    var result: [String: Any] = ["swid": swid, "espnS2": s2, "leagueIds": ids]
                    if let current = current {
                        result["leagueId"] = current
                    } else if let first = ids.first {
                        result["leagueId"] = first
                    }
                    let finish = self.onFinish
                    self.clearEspnSession {
                        self.dismiss(animated: true) {
                            finish?(result)
                        }
                    }
                }
            }
        }
    }

    private func clearEspnSession(completion: @escaping () -> Void) {
        deleteEspnSessionCookies(from: webView.configuration.websiteDataStore.httpCookieStore, completion: completion)
    }

    private func readSession(_ completion: @escaping (_ swid: String, _ s2: String) -> Void) {
        let store = webView.configuration.websiteDataStore.httpCookieStore
        store.getAllCookies { [weak self] cookies in
            let stored = EspnLoginSheet.sessionPair(cookies)
            guard let webView = self?.webView else {
                completion(stored.swid, stored.s2)
                return
            }
            webView.evaluateJavaScript(EspnLoginSheet.cookieScript) { value, _ in
                let js = value as? [String: String] ?? [:]
                let swid = stored.swid.isEmpty ? EspnLoginSheet.cookieText(js["swid"] ?? "", decodePercent: true) : stored.swid
                let s2 = stored.s2.isEmpty ? EspnLoginSheet.cookieText(js["espnS2"] ?? "", decodePercent: false) : stored.s2
                completion(swid, s2)
            }
        }
    }

    private static let cookieScript = """
    (function(){
      function read(name, decode){
        var parts=document.cookie?document.cookie.split(';'):[];
        for(var i=0;i<parts.length;i++){
          var part=parts[i].replace(/^\\s+/, '');
          if(part.toLowerCase().indexOf(name.toLowerCase()+'=')===0){
            var raw=part.slice(name.length+1);
            if(!decode) return raw;
            try { return decodeURIComponent(raw); } catch(e){ return raw; }
          }
        }
        return '';
      }
      return {swid:read('SWID', true), espnS2:read('espn_s2', false)};
    })()
    """

    private static func cookieText(_ value: String, decodePercent: Bool) -> String {
        var text = value.trimmingCharacters(in: .whitespacesAndNewlines)
        if decodePercent, text.contains("%"), let decoded = text.removingPercentEncoding {
            text = decoded
        }
        let lower = text.lowercased()
        if lower.hasPrefix("swid=") {
            text = String(text.dropFirst(5)).trimmingCharacters(in: .whitespacesAndNewlines)
            if text.contains("%"), let decoded = text.removingPercentEncoding {
                text = decoded
            }
        } else if lower.hasPrefix("espn_s2=") {
            text = String(text.dropFirst(8)).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        text = text.trimmingCharacters(in: CharacterSet(charactersIn: "\"'"))
        if decodePercent {
            return withSwidBraces(text)
        }
        return text
    }

    private static func withSwidBraces(_ value: String) -> String {
        let text = value.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.hasPrefix("{"), text.hasSuffix("}") { return text }
        let pattern = #"^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$"#
        if text.range(of: pattern, options: .regularExpression) != nil {
            return "{\(text)}"
        }
        return text
    }

    private static func sessionPair(_ cookies: [HTTPCookie]) -> (swid: String, s2: String) {
        func pick(_ name: String) -> String {
            let matches = cookies.filter {
                $0.name.compare(name, options: .caseInsensitive) == .orderedSame && !$0.value.isEmpty
            }
            let ranked = matches.sorted { a, b in
                func rank(_ cookie: HTTPCookie) -> Int {
                    let domain = cookie.domain.lowercased()
                    if domain.contains("espn.com") { return 2 }
                    if domain.contains("go.com") || domain.contains("disney.com") { return 1 }
                    return 0
                }
                let ar = rank(a)
                let br = rank(b)
                if ar != br { return ar > br }
                let aDate = a.expiresDate ?? .distantPast
                let bDate = b.expiresDate ?? .distantPast
                return aDate > bDate
            }
            let raw = ranked.first?.value ?? ""
            if name.compare("SWID", options: .caseInsensitive) == .orderedSame {
                return cookieText(raw, decodePercent: true)
            }
            return cookieText(raw, decodePercent: false)
        }
        return (pick("SWID"), pick("espn_s2"))
    }

    private func noteLeague(from url: URL?) {
        if let id = leagueId(from: url) {
            seenLeagueId = id
        }
    }

    private func leagueId(from url: URL?) -> String? {
        guard let url else { return nil }
        if let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?
            .first(where: { $0.name == "leagueId" })?
            .value,
           query.range(of: #"^\d+$"#, options: .regularExpression) != nil {
            return query
        }
        let absolute = url.absoluteString
        guard let regex = try? NSRegularExpression(pattern: "leagueId=(\\d+)"),
              let match = regex.firstMatch(in: absolute, range: NSRange(absolute.startIndex..., in: absolute)),
              let piece = Range(match.range(at: 1), in: absolute) else {
            return nil
        }
        return String(absolute[piece])
    }
}
