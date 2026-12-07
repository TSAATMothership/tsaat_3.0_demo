'use strict';
const workspaceTour = require('./workspace.cjs');

module.exports = workspaceTour(null, [
  ['Start in End Point Explorer with Aegis Mesh North on 5 December. Check the matching endpoint records.',
    'Open Business Service in the header to see the available services.',
    async({app,point,requireRows}) => {await requireRows();await point(app.locator('.endpoint-total'));},
    ({choose}) => choose('button',/^Business Service/)],
  ['Find Secure Email Gateway and tick its checkbox.',
    'Choose Update. This service selects the ICT systems associated with it.',
    ({choose}) => choose('checkbox','Secure Email Gateway'),
    async({choose,ready,requireRows}) => {await choose('button','Update Business Service filter');await ready();await requireRows();}],
  ['Open Security Domain to review the included classifications.',
    'Clear SECRET and choose Update to apply the remaining domains.',
    ({choose}) => choose('button',/^Security Domain/),
    async({choose,ready,requireRows}) => {await choose('checkbox','SECRET');await choose('button','Update Security Domain filter');await ready();await requireRows();}],
  ['Set Date to 31 October 2026, a recorded weekly snapshot.',
    'Check that the snapshot shows 31 October, then read the endpoint total for this service.',
    async({app,point,ready,requireRows}) => {
      const date=app.getByLabel('Data date');
      await point(date);await date.fill('2026-10-31');await date.press('Tab');
      await app.locator('.endpoint-total small').filter({hasText:'2026-10-31'}).waitFor();
      await ready();await requireRows();
    },
    ({app,point}) => point(app.locator('.endpoint-total'))],
  ['Open Installed Software Explorer with the same applied filters.',
    'Check that the service, domains and selected date carry across.',
    ({open}) => open('Installed Software Explorer'),
    async({app,point,assert,requireRows}) => {const url=new URL(app.url());const params=new URL(url.hash.slice(1)||url.href,'https://practice.invalid').searchParams;assert.ok(params.get('businessService'));assert.equal(params.get('dataDate'),'2026-10-31');await requireRows();await point(app.getByRole('button',{name:/^Business Service/}));}]
]);

