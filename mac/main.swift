import AppKit

let app = NSApplication.shared
let controller = Controller()
app.setActivationPolicy(.regular)
app.delegate = controller
let menu = NSMenu()
let item = menu.addItem(withTitle: "HTTP404", action: nil, keyEquivalent: "")
item.submenu = NSMenu()
item.submenu?.addItem(
  withTitle: "Quit HTTP404", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
app.mainMenu = menu
app.run()
