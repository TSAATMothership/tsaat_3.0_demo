'use strict';

// Each chapter demonstrates two actions or evidence checks in a real lab window.
module.exports = function workspaceTour(pageTitle, chapters) {
  return {
    scenes: chapters.map(([first, second]) => ({ captions: [first, second] })),
    async run(tools) {
      const { app, record, open, caption, point, click } = tools;
      const role = (kind, name) => app.getByRole(kind, { name, exact: typeof name === 'string' }).first();
      const show = (kind, name) => point(role(kind, name));
      const choose = (kind, name) => click(role(kind, name));
      const controls = { ...tools, role, show, choose };
      for (const [i, chapter] of chapters.entries()) {
        const [, , firstAction, secondAction] = chapter;
        await record(i, async at => {
          if (i === 0 && pageTitle) await at(0.5, () => open(pageTitle));
          await at(2, () => firstAction(controls));
          await at(6.5, () => caption(i, 1));
          await at(7.5, () => secondAction(controls));
        });
      }
    }
  };
};
