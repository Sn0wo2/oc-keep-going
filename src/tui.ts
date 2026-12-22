import { Plugin } from "@opencode/plugin/tui"

import { getHidden, getMessage } from "./options.js"

export default Plugin.define({
  id: "oc-keep-going",
  setup(ctx) {
    const hidden = getHidden(ctx.options)
    const message = getMessage(ctx.options)
    // Prime native watched reads: a first read inside the key handler has no snapshot yet.
    void ctx.ui.model.current()
    void ctx.ui.router.current()
    const composerKey = "keep-going.composer"
    const carrier = Reflect.get(ctx, Symbol.for("opencode.carrier")) as
      | {
          watch(key: string, request: { type: "composer" }): void
          read(key: string): { focused: boolean; text: string } | undefined
        }
      | undefined
    carrier?.watch(composerKey, { type: "composer" })
    let sending = false

    return ctx.ui.slot({
      append: "prompt.footer",
      render(prompt) {
        ctx.keymap.layer(() => {
          return {
            priority: 1000,
            enabled: () => prompt.mode === "normal" && !!prompt.sessionID,
            commands: [
              {
                id: "keep-going.send",
                title: "Keep Going",
                bind: "return",
                run: () => {
                  const composer = carrier?.read(composerKey)
                  if (carrier && !composer?.focused) return false
                  const text = carrier ? composer?.text : ctx.renderer.currentFocusedEditor?.plainText
                  if (text === undefined || text.trim() !== "") return false

                  const route = ctx.ui.router.current()
                  if (route.type !== "session" || route.sessionID !== prompt.sessionID) return false
                  if (sending) return

                  const sessionID = route.sessionID
                  sending = true
                  return (async () => {
                    try {
                      const model = ctx.ui.model.current()
                      if (!model) throw new Error("No model selected")
                      await ctx.client.session.switchModel({
                        sessionID,
                        model: {
                          providerID: model.providerID,
                          id: model.modelID,
                          ...(model.variant !== undefined && { variant: model.variant }),
                        },
                      })
                      const request = {
                        sessionID,
                        text: message,
                        metadata: { source: "oc-keep-going" },
                        resume: true,
                      }
                      if (hidden) await ctx.client.session.synthetic(request)
                      else await ctx.client.session.prompt(request)
                    } catch {
                      ctx.ui.toast.show({ variant: "error", message: "Could not continue the session." })
                    } finally {
                      sending = false
                    }
                  })()
                },
              },
            ],
          }
        })
        return null
      },
    })
  },
})
