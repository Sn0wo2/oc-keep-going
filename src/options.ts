export function getHidden(options: Readonly<Record<string, unknown>>) {
  const hidden = options.hidden
  if (hidden === undefined) return true
  if (typeof hidden !== "boolean") throw new Error("oc-keep-going hidden option must be a boolean")
  return hidden
}

export function getMessage(options: Readonly<Record<string, unknown>>) {
  const message = options.message
  if (message === undefined) return "Continue."
  if (typeof message !== "string" || message.trim() === "") {
    throw new Error("oc-keep-going message option must be a non-empty string")
  }
  return message
}
