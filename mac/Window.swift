import AppKit

extension Controller {
  func configureWindow() {
    window.title = "HTTP404"
    window.delegate = self
    window.isReleasedWhenClosed = false

    guard let content = window.contentView else { return }
    let stack = NSStackView(views: [makeTitle(), status, makeAddress(), detail, makeButtons()])
    stack.orientation = .vertical
    stack.alignment = .leading
    stack.spacing = 12
    stack.translatesAutoresizingMaskIntoConstraints = false
    content.addSubview(stack)
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 28),
      stack.centerYAnchor.constraint(equalTo: content.centerYAnchor),
      detail.widthAnchor.constraint(equalToConstant: 354),
      detail.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
    ])

  }
  private func makeTitle() -> NSTextField {
    let title = NSTextField(labelWithString: "HTTP404")
    title.font = .systemFont(ofSize: 26, weight: .bold)
    status.font = .systemFont(ofSize: 14, weight: .semibold)
    status.textColor = .secondaryLabelColor
    detail.textColor = .secondaryLabelColor
    detail.maximumNumberOfLines = 3

    return title
  }
  private func makeAddress() -> NSTextField {
    let url = NSTextField(labelWithString: LocalServer.address.absoluteString)
    url.font = .monospacedSystemFont(ofSize: 14, weight: .regular)
    url.isSelectable = true

    return url
  }
  private func makeButtons() -> NSStackView {
    for button in [startButton, stopButton] {
      button.target = self
      button.controlSize = .large
      button.bezelStyle = .rounded
      button.widthAnchor.constraint(greaterThanOrEqualToConstant: 104).isActive = true
    }
    startButton.keyEquivalent = "\r"
    stopButton.isEnabled = false
    let buttons = NSStackView(views: [startButton, stopButton])
    buttons.spacing = 10

    return buttons
  }
}
