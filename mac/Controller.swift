import AppKit

final class Controller: NSObject, NSApplicationDelegate, NSWindowDelegate {
  let window = NSWindow(
    contentRect: NSMakeRect(0, 0, 410, 266), styleMask: [.titled, .closable, .miniaturizable],
    backing: .buffered, defer: false)
  private let server = LocalServer()
  let status = NSTextField(labelWithString: "Stopped")
  let detail = NSTextField(
    wrappingLabelWithString: "Start the local server to open your workspace in Chrome.")
  let startButton = NSButton(title: "Start", target: nil, action: #selector(startOrOpen))
  let stopButton = NSButton(title: "Stop", target: nil, action: #selector(stopServer))

  func applicationDidFinishLaunching(_ notification: Notification) {
    configureWindow()
    server.onStateChanged = { [weak self] state in self?.display(state) }
    window.center()
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }
  private func display(_ state: LocalServer.State) {
    startButton.isEnabled = false
    stopButton.isEnabled = false
    status.textColor = .secondaryLabelColor
    switch state {
    case .stopped(let message):
      status.stringValue = "Stopped"
      detail.stringValue = message
      startButton.title = "Start"
      startButton.isEnabled = true
    case .starting:
      status.stringValue = "Starting…"
    case .running:
      status.stringValue = "Running"
      status.textColor = .systemGreen
      detail.stringValue =
        "Keep this window open. Click Stop or close the window to shut down the server."
      startButton.title = "Open client"
      startButton.isEnabled = true
      stopButton.isEnabled = true
      openClient()
    case .stopping:
      status.stringValue = "Stopping…"
    }
  }
  @objc func startOrOpen() {
    if case .running = server.state { openClient() } else { server.start() }
  }
  @objc func stopServer() { server.stop() }
  private func openClient() {
    let workspace = NSWorkspace.shared
    guard let chrome = workspace.urlForApplication(withBundleIdentifier: "com.google.Chrome") else {
      workspace.open(LocalServer.address)
      return
    }
    workspace.open([LocalServer.address], withApplicationAt: chrome, configuration: .init()) {
      _, error in
      if error != nil { DispatchQueue.main.async { workspace.open(LocalServer.address) } }
    }
  }

  func windowWillClose(_ notification: Notification) { NSApp.terminate(nil) }
  func applicationWillTerminate(_ notification: Notification) { server.stop() }
}
