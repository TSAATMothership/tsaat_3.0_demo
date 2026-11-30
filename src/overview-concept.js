// Concept 1 shares the original chapter frames, origins and terrain, with a v2.0 narrative.
const c1Chapters = [
  {id:'what',number:'01',title:'TSAAT Overview',label:'Introduction'},
  {id:'origins',number:'02',title:'Where did it come from?',label:'Origins'},
  {id:'terrain',number:'03',title:'What is the cyber terrain?',label:'Cyber Terrain'},
  {id:'investigate',number:'04',title:'TSAAT\'s objective is to help reduce the threat surface area of critical ICT Systems',label:'Threat Surface'},
  {id:'process',number:'05',title:'TSAAT Process',label:'TSAAT Process'},
  {id:'governance',number:'06',title:'TSAAT Governance Process',label:'Governance'},
  {id:'benefits',number:'07',title:'TSAAT benefits',label:'Benefits'}
];
const c1ProcessSteps = [
  {id:'discovery',number:'05.1',title:'Discovery',label:'Discovery',parent:'process'},
  {id:'evidence',number:'05.2',title:'Evidence',label:'Evidence',parent:'process'},
  {id:'modelling',number:'05.3',title:'ICT System Modelling',label:'Modelling',parent:'process'},
  {id:'compliance',number:'05.4',title:'Compliance',label:'Compliance',parent:'process'},
  {id:'remediation',number:'05.5',title:'Remediation/Investigation',label:'Remediation',parent:'process'}
];
const c1Navigation = c1Chapters.flatMap(chapter=>chapter.id==='process'?[chapter,...c1ProcessSteps]:[chapter]);
const c1Benefits = [
  {label:'Understand exposure',title:'See risk in system context.',body:'Connect discovery, configuration, lifecycle, accreditation and vulnerability information to the ICT systems being assessed.'},
  {label:'Use repeatable evidence',title:'Compare dated observations and measures.',body:'Use the recorded evidence and compliance criteria to understand findings at a known point in time. Evidence and compliance scores are timestamped every 24 hours.'},
  {label:'Prioritise treatment',title:'Direct attention to the systems needing action.',body:'Use TSAAT reports to support investigation, remediation, reinvestment, modernisation and decommissioning decisions.'},
  {label:'Clarify ownership',title:'Put the next step with the right owner.',body:'ICT system owners initiate remediation. Discovery tool owners address coverage gaps that leave missing evidence in TSAAT reports.'}
];
function c1Section(id) {
  if(id==='origins'||id==='terrain')return ovSection(id);
  if(id==='benefits')return {id,number:'07',kicker:'Evidence that supports a decision',title:'TSAAT benefits',lead:'Understand the risk. Prioritise the response.',body:['TSAAT provides a repeatable assessment of the threat surface of ICT systems hosted within the Cyber Terrain.','Combine system context with dated evidence to identify the areas requiring investigation and treatment.'],takeaway:'Use the assessment to decide where investigation and remediation are needed.'};
  const chapter=c1ChapterContent.find(item=>item.id===(id==='investigate'?'noncompliance':id));
  const meta=c1Navigation.find(item=>item.id===id);
  return {...chapter,...meta};
}
function c1Film(section) {
  const {id}=section;
  const choices=id==='benefits'?c1Benefits:section.options;
  const byChoice=['investigate','compliance','benefits'].includes(id);
  const scenes=(byChoice?choices:section.frames).map((item,index)=>({
    headline:byChoice?item.label:item.title, body:item.body,
    frame:byChoice?2:index, option:byChoice?index:0
  }));
  const seconds=7;
  const time=index=>new Date(index*seconds*1000).toISOString().slice(11,23);
  const captions='WEBVTT\n\n'+scenes.map((scene,index)=>time(index)+' --> '+time(index+1)+'\n'+scene.body).join('\n\n');
  return {file:'tsaat-'+id+'.mp4',duration:seconds*scenes.length,scenes,captions};
}
function c1Copy(section,level=2) {
  return `<div class="ov-copy"><div class="c1-terrain-kicker-row"><p class="ov-kicker"><span>${safe(section.number)}</span>${section.parent?'TSAAT Process / ':''}${safe(section.kicker)}</p>${ovFilmButton({...section,video:c1Film(section)})}</div><div class="ov-heading-row"><h${level} id="ov-title-${safe(section.id)}" tabindex="-1">${safe(section.title)}</h${level}></div><p class="ov-lead">${['investigate','governance'].includes(section.id)?'<span>'+safe(section.lead)+'</span>':safe(section.lead)}</p><div class="ov-body">${ovParagraphs(section.body)}</div></div>`;
}
function c1QuestionsDialog() {
  const business=[
    'What is the Application Name?',
    'What is the Application ID?',
    'What is the Software ID?',
    'What is the Security Accreditation ID?',
    'What is the ICT Environment?',
    'What is the Environment (Dev,TST,PRD)?',
    'Who is the Business Owner/Product Sponsor?',
    'Who is the Business/Capability Manager?',
    'Who is the Application Manager?',
    'Who is the Provider/Vendor?',
    'What is the ICT Security Domain?',
    'Who is the Primary Support Group (in DSMS)?',
    'Who is the Change Team (in DSMS)?',
    'Who is the SACM Team (in DSMS)?',
    'Is the ICT System ADF Mission Critical (Y/N)?',
    'Is the ICT System Business Critical (Y/N)?',
    'What is the impact to ADF if not working?',
    'Is the ICT System Funded (Y/N/Partially)',
    'Does the ICT System have Architecture approvals?'
  ];
  const technical=[
    'Servers hosting Software that is N-2+?',
    'ICT Systems hosting Software that is N-2+?',
    'Servers hosting Operating Systems that is N-2+?',
    'ICT Systems Operating Systems that is N-2+?',
    'Servers hosting vulnerable Software?',
    'ICT Systems hosting vulnerable Software?',
    'Servers hosting software which is EOL?',
    'ICT Systems hosting software which is EOL?',
    'Physical Servers which are EOL?'
  ];
  const group=(title,questions,offset)=>`<section><h3>${title}</h3><ol>${questions.map((question,index)=>`<li><b>Q${String(offset+index+1).padStart(3,'0')}</b><span>${safe(question)}</span></li>`).join('')}</ol></section>`;
  return `<dialog id="c1-questions" aria-labelledby="c1-questions-title"><header><h2 id="c1-questions-title">Compliance questions</h2><form method="dialog"><button autofocus>Close</button></form></header><div class="c1-question-list">${group('Business Questions',business,0)}${group('Technical Questions',technical,business.length)}</div></dialog>`;
}
function c1Expand(id) {
  return `<div class="ov-diagram-tools"><span>Illustrative model</span><button type="button" data-ov-expand="${id}" aria-label="Expand ${safe(c1Section(id).title)} diagram" aria-haspopup="dialog" aria-controls="overview-diagram-dialog">${icon('scan',16)}<span>Expand diagram</span></button>${id==='investigate'?'<button class="c1-question-button" type="button" aria-haspopup="dialog" aria-controls="c1-questions">Compliance questions</button>':''}</div>`;
}
function c1Workbench(id,sectionId=id) {
  const chapter=c1ChapterContent.find(item=>item.id===id);
  const frames=chapter.options[0]?.frames||chapter.frames;
  const process=!chapter.options.length;
  return `<div class="c1-workbench${process?' c1-process-workbench':''}" data-c1-story="${id}" data-playback="waiting" data-step="0">
    ${process?'':`<div class="ov-explore-panel"><p class="ov-explore-prompt">${id==='compliance'?'Select a measure':'Explore the assessment'}</p><div class="c1-options" role="group" aria-label="${safe(chapter.title)} focus">${chapter.options.map((option,index)=>`<button type="button" data-c1-option="${index}" aria-pressed="${index===0}" aria-controls="c1-${id}-detail c1-${id}-graphic"><small>${String(index+1).padStart(2,'0')}</small><span>${safe(option.label)}</span>${icon('chev',14)}</button>`).join('')}</div><div id="c1-${id}-detail" class="ov-live-detail c1-detail" aria-live="polite" aria-atomic="true">${ovDetail(chapter.options[0])}</div></div>`}
    <div class="c1-player"><div class="ov-visual c1-stage-visual">${c1Expand(sectionId)}<div id="c1-${id}-graphic" class="c1-graphic" role="group" aria-label="${safe(chapter.title)} animated example">${c1ChapterArt(id,0,0)}</div><p class="c1-diagram-note">${id==='governance'?'Select a phase to trace its connections.':process?'Follow the five stages, then explore each subsection below.':'Illustrative evidence and system records. Select a focus or step through the story.'}</p></div>
    <div class="c1-transport" role="group" aria-label="${safe(chapter.title)} playback"><button type="button" data-c1-play aria-label="Pause ${safe(chapter.title)} animation">Pause</button><button type="button" data-c1-replay aria-label="Replay ${safe(chapter.title)} animation">Replay</button><span data-c1-status>Plays when in view</span><span class="c1-step-position">${frames.length} ${process?'stages':'moments'}</span></div>
    <div class="c1-progress" data-c1-progress role="progressbar" aria-label="${safe(chapter.title)} animation progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    <div class="c1-moments" role="group" aria-label="${safe(chapter.title)} story moments">${frames.map((frame,index)=>`<button type="button" data-c1-step="${index}" aria-pressed="${index===0}" aria-label="Moment ${index+1}: ${safe(frame.title)}" aria-controls="c1-${id}-graphic c1-${id}-caption"><span>${index+1}</span><b>${safe(frame.title)}</b></button>`).join('')}</div>
    <div id="c1-${id}-caption" class="ov-live-detail c1-caption" aria-live="polite" aria-atomic="true">${ovDetail(frames[0])}</div></div>
  </div>`;
}
function overviewConceptPage() {
  // Reuse the complete original sections so their text, artwork and video stay identical.
  const template=document.createElement('template');template.innerHTML=overviewPage();
  const root=template.content.querySelector('.overview-page');root.classList.add('concept-page');
  root.querySelector('.ov-rail-track').innerHTML=c1Chapters.map((chapter,index)=>`<button type="button" data-ov-jump="${chapter.id}" aria-label="Chapter ${index+1}: ${safe(chapter.title)}" aria-controls="ov-${chapter.id}${chapter.id==='process'?' c1-process-subnav':''}" ${chapter.id==='process'?'aria-expanded="false"':''} ${index===0?'aria-current="step"':''} title="${safe(chapter.title)}"><span>${chapter.number}</span><b>${safe(chapter.label)}</b></button>`).join('');
  root.querySelector('.ov-rail-track').insertAdjacentHTML('afterend',`<div class="c1-process-subnav" id="c1-process-subnav" role="group" aria-label="TSAAT Process subsections" aria-hidden="true" inert><span>TSAAT Process</span>${c1ProcessSteps.map(step=>`<button type="button" data-ov-jump="${step.id}" aria-label="Subsection ${step.number}: ${safe(step.title)}" aria-controls="ov-${step.id}"><small>${step.number}</small><b>${safe(step.label)}</b></button>`).join('')}</div>`);
  const chapterOption=chapter=>`<option value="${chapter.id}">${chapter.number} &middot; ${safe(chapter.title)}</option>`;
  root.querySelector('[data-ov-chapter-select]').innerHTML=c1Chapters.map(chapter=>chapter.id==='process'?`<optgroup label="05 · TSAAT Process">${chapterOption(chapter)}${c1ProcessSteps.map(chapterOption).join('')}</optgroup>`:chapterOption(chapter)).join('');
  root.querySelector('[data-ov-chapter-count]').textContent='01 / 07';
  const intro=root.querySelector('#ov-what');
  intro.querySelector('.ov-intro-copy').innerHTML=`<p class="ov-kicker"><span>01</span>Evidence-based assessment / TSAAT v2.0</p><h1 tabindex="-1">TSAAT Overview</h1><div class="ov-kinetic" aria-hidden="true"><span>Understand the ICT System.</span><span>Assess its threat surface. Act...</span></div><div class="ov-heading-row"><h2 id="ov-title-what" tabindex="-1">What is TSAAT?</h2></div><p class="ov-lead">Turn system evidence into informed action.</p><div class="ov-body"><p>The Threat Surface Area Assessment Tool brings discovery, configuration, lifecycle, accreditation and vulnerability information together to identify, measure and prioritise cyber security risk.</p><p>TSAAT v2.0 focuses on ICT systems hosted within the Cyber Terrain, with an emphasis on server infrastructure and the software supporting critical systems.</p></div><div class="ov-intro-actions"><button type="button" class="button secondary" data-ov-jump="discovery">Explore the process ${icon('arrow',16)}</button><button type="button" class="ov-scroll-cue" data-ov-jump="origins">Explore the history</button></div>`;
  const terrain=intro.closest('.concept-page')?.querySelector('#ov-terrain') || intro.getRootNode().querySelector('#ov-terrain');
  const terrainKicker=terrain.querySelector('.ov-kicker');
  const terrainRow=document.createElement('div');
  terrainRow.className='c1-terrain-kicker-row';
  terrainKicker.before(terrainRow);
  terrainRow.append(terrainKicker,terrain.querySelector('.ov-film-button'));
  intro.querySelector('.ov-hero-visual').innerHTML=c1Expand('what')+c1HeroArt()+'<div class="ov-visual-caption">Cyber terrain + system context = evidence, compliance and action.</div>';
  intro.querySelector('.ov-process').innerHTML=`<h3 id="ov-process-title">TSAAT Process</h3><ol aria-labelledby="ov-process-title">${c1ProcessSteps.map(chapter=>`<li class="ov-process-step"><span>${safe(chapter.title)}</span><small>${{discovery:'Collect observations',modelling:'Establish system context',evidence:'Observe and measure',compliance:'Apply threat surface criteria',remediation:'Act on the evidence'}[chapter.id]}</small></li>`).join('')}</ol>`;
  intro.querySelector('.ov-intro-actions [data-ov-jump="discovery"]').dataset.ovJump='process';
  const investigate=root.querySelector('#ov-investigate');
  investigate.querySelector('.ov-investigate-intro').innerHTML=c1Copy(c1Section('investigate'))+c1Workbench('noncompliance','investigate');
  investigate.querySelector('#ov-vulnerabilities').remove();
  investigate.querySelector('#ov-shadow').remove();investigate.querySelector('#ov-services').remove();root.querySelector('#ov-reporting').remove();
  const benefits=root.querySelector('#ov-benefits');
  benefits.insertAdjacentHTML('beforebegin',`<section class="c1-process-group" id="ov-process" data-ov-section="process" aria-labelledby="ov-title-process"><div class="ov-section c1-process-overview" data-ov-frame="process" tabindex="0">${c1Copy(c1Section('process'))}${c1Workbench('process')}${ovTakeaway(c1Section('process'))}</div>${c1ProcessSteps.map(chapter=>`<section class="ov-section c1-process-section" id="ov-${chapter.id}" data-ov-frame="${chapter.id}" data-ov-section="${chapter.id}" data-c1-parent="process" tabindex="0" aria-labelledby="ov-title-${chapter.id}">${c1Copy(c1Section(chapter.id),3)}${c1Workbench(chapter.id)}${ovTakeaway(c1Section(chapter.id))}</section>`).join('')}</section>`);
  benefits.innerHTML=`<div class="ov-section-top">${c1Copy(c1Section('benefits'))}</div><div class="ov-benefit-grid" role="group" aria-label="Explore TSAAT benefits">${c1Benefits.map((benefit,index)=>`<button type="button" data-ov-benefit="${index}" aria-pressed="${index===0}" aria-controls="ov-benefit-detail"><span class="ov-benefit-number">${String(index+1).padStart(2,'0')}</span><strong>${safe(benefit.label)}</strong><span class="ov-benefit-arrow" aria-hidden="true">&#8599;</span></button>`).join('')}</div><div id="ov-benefit-detail" class="ov-live-detail ov-benefit-detail" aria-live="polite" aria-atomic="true">${ovDetail(c1Benefits[0])}</div>${ovTakeaway(c1Section('benefits'))}<div class="ov-next"><div><p class="ov-eyebrow">FROM EVIDENCE TO ACTION</p><h3>Start with discovery and context.</h3><p>Follow the five stages to understand an ICT system assessment.</p></div><button type="button" class="button primary" data-ov-jump="discovery">Review the process ${icon('arrow',17)}</button></div>`;
  root.querySelector('.ov-ending p').textContent='TSAAT v2.0 concept based on the supplied What is the TSAAT overview. Diagrams and records are illustrative.';
  benefits.querySelector('[data-ov-jump="discovery"]').dataset.ovJump='process';
  benefits.insertAdjacentHTML('beforebegin',`<section class="ov-section c1-process-section" id="ov-governance" data-ov-frame="governance" data-ov-section="governance" tabindex="0" aria-labelledby="ov-title-governance">${c1Copy(c1Section('governance'))}${c1Workbench('governance')}</section>`);
  root.insertAdjacentHTML('beforeend',c1QuestionsDialog());
  return root.outerHTML;
}
