import AppKit

final class Controller: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private var window: NSWindow!
    private var server: Process?
    private var lifetime: Pipe?
    private let status = NSTextField(labelWithString: "Stopped")
    private let detail = NSTextField(wrappingLabelWithString: "Start the local server to open your workspace in Chrome.")
    private let main = NSButton(title: "Start", target: nil, action: #selector(startOrOpen))
    private let stop = NSButton(title: "Stop", target: nil, action: #selector(stopServer))
    private let address = URL(string: "http://127.0.0.1:4040/")!
    private var stopping = false
    private var ready = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        window = NSWindow(contentRect: NSMakeRect(0,0,410,266), styleMask: [.titled,.closable,.miniaturizable], backing: .buffered, defer: false)
        window.title = "HTTP404"
        window.delegate = self
        window.isReleasedWhenClosed = false
        let title = NSTextField(labelWithString: "HTTP404")
        title.font = .systemFont(ofSize: 26, weight: .bold)
        status.font = .systemFont(ofSize: 14, weight: .semibold)
        status.textColor = .secondaryLabelColor
        detail.textColor = .secondaryLabelColor
        detail.maximumNumberOfLines = 3
        let url = NSTextField(labelWithString: address.absoluteString)
        url.font = .monospacedSystemFont(ofSize: 14, weight: .regular)
        url.isSelectable = true
        for button in [main,stop] {
            button.target = self
            button.controlSize = .large
            button.bezelStyle = .rounded
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 104).isActive = true
        }
        main.keyEquivalent = "\r"
        stop.isEnabled = false
        let buttons = NSStackView(views: [main,stop])
        buttons.spacing = 10
        let stack = NSStackView(views: [title,status,url,detail,buttons])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        window.contentView!.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: window.contentView!.leadingAnchor, constant: 28),
            stack.centerYAnchor.constraint(equalTo: window.contentView!.centerYAnchor),
            detail.widthAnchor.constraint(equalToConstant: 354),
            detail.heightAnchor.constraint(greaterThanOrEqualToConstant: 48)
        ])
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func reset(_ message: String) {
        server = nil
        lifetime = nil
        ready = false
        stopping = false
        status.stringValue = "Stopped"
        status.textColor = .secondaryLabelColor
        detail.stringValue = message
        main.title = "Start"
        main.isEnabled = true
        stop.isEnabled = false
    }

    private func openClient() {
        let workspace = NSWorkspace.shared
        guard let chrome = workspace.urlForApplication(withBundleIdentifier: "com.google.Chrome") else {
            workspace.open(address)
            return
        }
        workspace.open([address], withApplicationAt: chrome, configuration: .init()) { _, error in
            if error != nil { DispatchQueue.main.async { workspace.open(self.address) } }
        }
    }

    @objc private func startOrOpen() {
        if ready { openClient(); return }
        guard server == nil else { return }
        let paths = ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/opt/local/bin/node"]
        guard let node = paths.first(where: { FileManager.default.isExecutableFile(atPath: $0) }) else {
            reset("Install Node.js 18 or newer from nodejs.org, then click Start again.")
            return
        }
        guard let script = Bundle.main.url(forResource: "server", withExtension: "mjs") else {
            reset("Missing server.mjs. Rebuild the app from the project folder.")
            return
        }
        let task = Process()
        let input = Pipe(), output = Pipe()
        task.executableURL = URL(fileURLWithPath: node)
        task.arguments = [script.path, "--controller"]
        task.environment = ["PORT":"4040"]
        task.standardInput = input
        task.standardOutput = output
        task.standardError = output
        server = task
        lifetime = input
        main.isEnabled = false
        status.stringValue = "Starting…"
        do { try task.run() } catch { reset(error.localizedDescription); return }
        DispatchQueue.global().async {
            var log = ""
            let reader = output.fileHandleForReading
            while true {
                let data = reader.availableData
                if data.isEmpty { break }
                log += String(decoding: data, as: UTF8.self)
                if log.contains("HTTP404 is running at http://127.0.0.1:4040\n") {
                    DispatchQueue.main.async {
                        guard self.server === task, task.isRunning, !self.ready, !self.stopping else { return }
                        self.ready = true
                        self.status.stringValue = "Running"
                        self.status.textColor = .systemGreen
                        self.detail.stringValue = "Keep this window open. Click Stop or close the window to shut down the server."
                        self.main.title = "Open client"
                        self.main.isEnabled = true
                        self.stop.isEnabled = true
                        self.openClient()
                    }
                }
            }
            task.waitUntilExit()
            let busy = log.contains("Port already in use")
            DispatchQueue.main.async {
                guard self.server === task else { return }
                self.reset(self.stopping ? "Click Start to reopen your workspace." :
                    busy ? "Port 4040 is already in use. Close the other server and click Start again." :
                    "Server exited unexpectedly. Check that Node.js 18 or newer is installed.")
            }
        }
    }

    @objc private func stopServer() {
        stopping = true
        status.stringValue = "Stopping…"
        main.isEnabled = false
        stop.isEnabled = false
        lifetime?.fileHandleForWriting.closeFile()
    }

    func windowWillClose(_ notification: Notification) { NSApp.terminate(nil) }
    func applicationWillTerminate(_ notification: Notification) {
        if server?.isRunning == true { server?.terminate() }
    }
}

let app = NSApplication.shared
let controller = Controller()
app.setActivationPolicy(.regular)
app.delegate = controller
let menu = NSMenu()
let item = menu.addItem(withTitle: "HTTP404", action: nil, keyEquivalent: "")
item.submenu = NSMenu()
item.submenu?.addItem(withTitle: "Quit HTTP404", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
app.mainMenu = menu
app.run()
