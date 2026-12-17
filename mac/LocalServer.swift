import Foundation

final class LocalServer {
  enum State {
    case stopped(String)
    case starting, running, stopping
  }
  static let port = 4040
  static let origin = "http://127.0.0.1:\(port)"
  static let address = URL(string: origin + "/")!
  private static let nodePaths = [
    "/opt/homebrew/bin/node", "/usr/local/bin/node", "/opt/local/bin/node",
  ]
  private var process: Process?
  private var input: Pipe?
  var onStateChanged: ((State) -> Void)?
  private(set) var state: State = .stopped("") {
    didSet { onStateChanged?(state) }
  }

  func start() {
    guard process == nil else { return }
    guard let node = Self.nodePaths.first(where: FileManager.default.isExecutableFile(atPath:))
    else {
      state = .stopped("Install Node.js 18 or newer from nodejs.org, then click Start again.")
      return
    }
    guard let script = Bundle.main.url(forResource: "server", withExtension: "mjs") else {
      state = .stopped("Missing server.mjs. Rebuild the app from the project folder.")
      return
    }
    launch(node: node, script: script)
  }

  private func launch(node: String, script: URL) {
    let task = Process()
    let output = Pipe()
    input = Pipe()
    task.executableURL = URL(fileURLWithPath: node)
    task.arguments = [script.path, "--controller"]
    task.environment = ["PORT": String(Self.port)]
    task.standardInput = input
    task.standardOutput = output
    task.standardError = output
    state = .starting
    do {
      try task.run()
      process = task
      observe(task, output.fileHandleForReading)
    } catch {
      input = nil
      state = .stopped(error.localizedDescription)
    }
  }

  private func observe(_ task: Process, _ reader: FileHandle) {
    DispatchQueue.global().async {
      var log = ""
      let ready = "READY " + Self.origin + "\n"
      while true {
        let data = reader.availableData
        if data.isEmpty { break }
        log += String(decoding: data, as: UTF8.self)
        if log.contains(ready) {
          DispatchQueue.main.async {
            guard case .starting = self.state, task.isRunning else { return }
            self.state = .running
          }
          log = ""
        }
      }
      task.waitUntilExit()
      let portBusy = log.contains("Port already in use")
      DispatchQueue.main.async { self.didExit(portBusy: portBusy) }
    }
  }

  private func didExit(portBusy: Bool) {
    process = nil
    input = nil
    if case .stopping = state {
      state = .stopped("Click Start to reopen your workspace.")
    } else if portBusy {
      state = .stopped("Port 4040 is already in use. Close the other server and click Start again.")
    } else {
      state = .stopped("Server exited unexpectedly. Check that Node.js 18 or newer is installed.")
    }
  }

  func stop() {
    guard process != nil else { return }
    state = .stopping
    input?.fileHandleForWriting.closeFile()
    input = nil
  }
}
