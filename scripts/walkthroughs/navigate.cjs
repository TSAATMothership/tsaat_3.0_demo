'use strict';
exports.scenes=[
  {captions:['Select Governance Insights to collapse or expand its five briefing links.','Open End Point Explorer under Discovery to inspect the selected network.']},
  {captions:['Choose Business Reporting in the Persona selector.','Its sidebar shows only the five Governance Insights pages.']},
  {captions:['Choose All sections (no persona) to restore the full navigation.','Return to End Point Explorer and check the records for Aegis Mesh North.']},
  {captions:['Add a second managed network, choose Update, and check the expanded inventory.','Open another explorer: the applied network, domains and date carry across.']},
];
exports.run=async({requireRows,app,ready,open,record,caption,point,click,assert})=>{
  await record(0,async at=>{
    const group=app.getByRole('button',{name:'Governance Insights',exact:true});
    await at(1,()=>click(group));
    await at(2.5,()=>click(group));
    await at(4,()=>point(app.getByRole('link',{name:'End Point Insights',exact:true})));
    await at(6.5,()=>caption(0,1));
    await at(7,()=>click(app.getByRole('link',{name:'End Point Explorer',exact:true})));
    await requireRows();
    await at(9,()=>point(app.locator('.endpoint-total')));
  });
  await record(1,async at=>{
    const persona=app.getByLabel('Active persona');
    await at(1,()=>point(persona));
    await at(3,()=>persona.selectOption({label:'Business Reporting'}));
    await at(4.5,()=>open('End Point Insights','Governance Insights'));
    const evidence=app.getByRole('region',{name:'Endpoint evidence at a glance'});
    await evidence.waitFor();
    assert.match(await evidence.innerText(),/\b[1-9]\d*\b/);
    await at(6.5,()=>caption(1,1));
    const views=app.getByRole('navigation',{name:'Views'});
    const insights=views.getByRole('button',{name:'Governance Insights',exact:true});
    await insights.waitFor();
    assert.equal(await views.getByRole('button').count(),1);
    assert.equal(await views.getByRole('link').count(),5);
    await at(8,()=>point(insights));
  });
  await record(2,async at=>{
    const persona=app.getByLabel('Active persona');
    await at(1,()=>point(persona));
    await at(3,()=>persona.selectOption({label:'All sections (no persona)'}));
    await at(5,()=>click(app.getByRole('link',{name:'End Point Explorer',exact:true})));
    await at(6.5,()=>caption(2,1));
    await requireRows();
    await at(9,()=>point(app.locator('.endpoint-total')));
  });
  await record(3,async at=>{
    await at(.5,()=>click(app.getByRole('button',{name:/^Managed Network/})));
    const options=app.getByRole('group',{name:'Managed Network options'});
    await at(2,()=>click(options.getByRole('checkbox',{checked:false}).first()));
    await at(4,()=>click(app.getByRole('button',{name:'Update Managed Network filter'})));
    await ready();await requireRows();
    await at(6.5,()=>caption(3,1));
    await at(7,()=>open('Installed Software Explorer'));
    assert.match(app.url(),/network=net-1/);await requireRows();
    await at(10,()=>point(app.getByRole('button',{name:/^Managed Network/})));
  });
};
