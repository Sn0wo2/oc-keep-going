export type KeepGoingOptions = {
  hidden?: boolean
  message?: string
}

export function getHidden(options: KeepGoingOptions) {
  if (options.hidden === undefined) return true
  if (typeof options.hidden !== "boolean") throw new Error("oc-keep-going hidden option must be a boolean")
  return options.hidden
}

export function getMessage(options: KeepGoingOptions) {
  if (options.message === undefined) return "Continue."
  if (typeof options.message !== "string" || options.message.trim() === "") {
    throw new Error("oc-keep-going message option must be a non-empty string")
  }
  return options.message
}
