function shellQuote(value) {
  return "'" + String(value).replaceAll("'", "'\\''") + "'";
}

export function curlCommand(request) {
  let command = "curl -X " + request.method + " " + shellQuote(request.url);
  for (const [name, value] of Object.entries(request.headers))
    command += " \\\n  -H " + shellQuote(name + ": " + value);
  if (request.body !== undefined) command += " \\\n  --data-raw " + shellQuote(request.body);
  return command;
}
