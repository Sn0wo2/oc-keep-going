import { Command, Plugin } from "@opencode/plugin/gui"

import { getHidden, getMessage } from "./options.js"

export default Plugin.define({
  setup(ctx) {
    const hidden = getHidden(ctx.options)
    const message = getMessage(ctx.options)
    let sending = false

    ctx.add(Command, {
      id: "send",
      title: "Keep going",
      bind: "enter",
      editable: true,
      hidden: true,
      run: () => {
        const composer = ctx.screen.current()?.composer
        const session = ctx.sessions.current()
        if (!(composer?.focused() && composer.quotable()) || composer.text().trim() !== "" || !session) return false
        if (sending) return
        sending = true
        void (async () => {
          try {
            const model = composer.model()
            if (!model) throw new Error("No model selected")
            await session.server.client.session.switchModel({
              sessionID: session.id,
              model: {
                providerID: model.providerID,
                id: model.modelID,
                ...(model.variant !== undefined && { variant: model.variant }),
              },
            })
            const request = {
              sessionID: session.id,
              text: message,
              metadata: { source: "oc-keep-going" },
              resume: true,
            }
            if (hidden) await session.server.client.session.synthetic(request)
            else await session.server.client.session.prompt(request)
          } catch {
            ctx.toast.show({ variant: "error", title: "Could not continue the session." })
          } finally {
            sending = false
          }
        })()
        return
      },
    })
  },
})
