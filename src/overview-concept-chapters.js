// Concept 1 chapter narratives and illustrative models. No live assessment data.
// A complete illustrative evidence period, continuing the preceding model and evidence chapters.
// These are example per-measure results, not production assessment rules or a combined score.
const c1ComplianceExample={
  system:'ICT System B',source:'Cyber Hub',period:'Day 1 / 06:00',
  environments:[
    {id:'production',name:'Production',servers:['D3','D11']},
    {id:'test',name:'Test',servers:['B-TST-01']}
  ],
  measures:[
    {id:'vulnerability',label:'Vulnerability status',title:'Assess the vulnerability measure',body:'Use the dated vulnerability evidence for each server. This Cyber Security Compliance example flags D3 while D11 and B-TST-01 meet the selected measure.',records:{D3:{observation:'Finding F-01',status:'non-compliant'},D11:{observation:'Meets measure',status:'compliant'},'B-TST-01':{observation:'Meets measure',status:'compliant'}}},
    {id:'os-version',label:'OS version',title:'Assess the operating system version measure',body:'Compare the operating system version evidence for each server. In this Software Compliance example, D3 and D11 are at N-2+; B-TST-01 meets the selected version measure.',records:{D3:{observation:'OS version N-2+',status:'non-compliant'},D11:{observation:'OS version N-2+',status:'non-compliant'},'B-TST-01':{observation:'OS version N',status:'compliant'}}},
    {id:'os-support',label:'OS support',title:'Assess the operating system support measure',body:'Check the operating system support evidence for each server. In this Software Compliance example, D3 and B-TST-01 are unsupported while D11 meets the support measure.',records:{D3:{observation:'Unsupported OS',status:'non-compliant'},D11:{observation:'Supported OS',status:'compliant'},'B-TST-01':{observation:'Unsupported OS',status:'non-compliant'}}},
    {id:'discovery-coverage',label:'Discovery Coverage',title:'Assess required discovery tool coverage',body:'Check that every required discovery tool is deployed and configured on each server. D3 has a tool not deployed; B-TST-01 has a tool not configured. D11 meets the measure. These are confirmed coverage failures; missing status evidence remains unknown.',records:{D3:{observation:'Tool not deployed',status:'non-compliant'},D11:{observation:'All tools configured',status:'compliant'},'B-TST-01':{observation:'Tool not configured',status:'non-compliant'}}}
  ]
};
function c1ComplianceResults(option=0) {
  const measure=c1ComplianceExample.measures[option]||c1ComplianceExample.measures[0];
  return c1ComplianceExample.environments.map(environment=>{
    const total=environment.servers.length;
    const compliant=environment.servers.filter(id=>measure.records[id]?.status==='compliant').length;
    const noncompliant=environment.servers.filter(id=>measure.records[id]?.status==='non-compliant').length;
    const missing=total-compliant-noncompliant;
    // Only the complete, non-empty example groups have calculable rates; gaps stay explicit.
    const complete=total>0&&missing===0;
    return {...environment,total,compliant,noncompliant,missing,complianceRate:complete?compliant/total*100:null,noncomplianceRate:complete?noncompliant/total*100:null};
  });
}
function c1ComplianceFrames(option) {
  const measure=c1ComplianceExample.measures[option],results=c1ComplianceResults(option);
  const resultText=results.map(result=>`${result.name}: ${result.compliant}/${result.total} compliant (${result.complianceRate===null?'coverage gap':result.complianceRate+'%'}), ${result.noncompliant}/${result.total} non-compliant (${result.noncomplianceRate===null?'coverage gap':result.noncomplianceRate+'%'}).`).join(' ');
  return [
    {title:'Use dated evidence',body:`Continue the ${c1ComplianceExample.period} evidence from ${c1ComplianceExample.source}. Inspect ${measure.label.toLowerCase()} for D3, D11 and B-TST-01; these are illustrative, complete records.`},
    {title:'Group servers by environment',body:`Keep ${c1ComplianceExample.system} membership explicit: Production contains D3 and D11 (${results[0].total} total); Test contains B-TST-01 (${results[1].total} total). Use each full environment total for this measure.`},
    {title:'Calculate each environment score',body:`${measure.label}. ${resultText} Each score belongs to this ICT system, environment, measure and evidence period.`}
  ];
}

const c1ChapterContent = [
  {
    id:'governance', title:'TSAAT Governance Process', number:'06', kicker:'Governance',
    lead:'Follow discovery evidence through to remediation.',
    body:['The model connects DCT discovery and modelling with compliance assessment and daily reporting.'],
    options:[],
    frames:[
      {title:'DCT Discovery & Modelling',body:'Discover DCT networks and identify ICT systems in DIIS. Align each system model with APM. Enforce discovery tool coverage and feed coverage checks back into system discovery.'},
      {title:'Compliance Measures Calculated',body:'Map controls and measures to CMDB asset types. Collect evidence from the discovery tools that serve as systems of record, then assess the measures across all CMDB asset types.'},
      {title:'Findings Reported',body:'Record findings every 24 hours and roll them up by network and ICT system. Initiate remediation workloads to reduce the threat surface area of the DCT.'}
    ]
  },
  {
    id:'noncompliance', title:'TSAAT\'s objective is to help reduce the threat surface area of critical ICT Systems', number:'04', kicker:'Identify the condition and its evidence',
    lead:'See what needs attention, and act on it.',
    body:['TSAAT helps identify non-compliance across cyber security, ICT system records, software and discovery coverage. Each example connects a condition to the evidence needed to investigate it.','Explore security vulnerabilities on servers, ATO or DIIS status, operating system versions and support, and discovery tools that are not deployed and configured.'],
    takeaway:'Validate the condition and its evidence, then assign the next action to the appropriate owner.',
    options:[
      {label:'Cyber Security Compliance',title:'Security vulnerabilities on servers',body:'Identify security vulnerabilities associated with a server. Check the finding, its discovery source and the affected software before planning treatment.',frames:[
        {title:'Identify the condition',body:'The illustrative server D3 has security vulnerability finding F-01 associated with its installed software.'},
        {title:'Check the evidence',body:'Review the dated vulnerability observation, the discovery source and D3’s membership of ICT System B. A finding does not establish exploitation.'},
        {title:'Assign the next action',body:'The ICT system owner investigates the server vulnerability and plans appropriate remediation using the validated evidence.'}
      ]},
      {label:'ICT System Compliance',title:'Track ATO status or DIIS status',body:'Use the ICT system records to track ATO status or DIIS status. Investigate expired or missing records and confirm the current position with the system owner.',frames:[
        {title:'Identify the condition',body:'The illustrative ICT System B records show an expired ATO status and a missing DIIS status. These are examples to investigate.'},
        {title:'Check the evidence',body:'Check ATO and DIIS records, their recorded dates and the system they apply to. Confirm whether the status is current, expired or missing.'},
        {title:'Assign the next action',body:'The ICT system owner confirms the records and initiates action to address the expired or missing status.'}
      ]},
      {label:'Software Compliance',title:'Check operating system version and support',body:'Identify operating systems at version N-2+ or no longer supported. Compare discovered versions with version and support information before deciding on action.',frames:[
        {title:'Identify the condition',body:'The illustrative server D3 has an operating system recorded at version N-2+ and no longer supported.'},
        {title:'Check the evidence',body:'Validate the discovered operating system version and its support information. Check the timestamp and the server’s system membership.'},
        {title:'Assign the next action',body:'The ICT system owner investigates the version or support issue and plans remediation, upgrade or replacement as appropriate.'}
      ]},
      {label:'Coverage Compliance',title:'Check discovery tool deployment and configuration',body:'Identify one or more discovery tools that are not deployed and configured. A missing tool or configuration can leave gaps in the evidence available to TSAAT.',frames:[
        {title:'Identify the condition',body:'The illustrative coverage check finds one discovery tool not deployed and another not configured for the ICT system.'},
        {title:'Check the evidence',body:'Check which discovery tools are deployed and configured for the system. Missing discovery evidence is a coverage gap, not evidence of compliance.'},
        {title:'Assign the next action',body:'Discovery tool owners investigate the deployment or configuration gaps and remediate coverage so subsequent evidence can be assessed.'}
      ]}
    ],
    frames:[
      {title:'Identify the condition',body:'Identify the condition that requires investigation in the selected compliance example.'},
      {title:'Check the evidence',body:'Check the relevant observations or records, their time and their ICT system context.'},
      {title:'Assign the next action',body:'Assign investigation and treatment to the ICT system owner or the discovery tool owner, as appropriate.'}
    ]
  },
  {
    id:'process', title:'TSAAT Process', number:'05', kicker:'From discovery to informed action',
    lead:'Follow the five stages of the TSAAT process.',
    body:['Discovery supplies observations; evidence preserves the facts and measures. Modelling connects them to the ICT system and its environments.','Compliance produces scores for each environment and measure. System owners and discovery tool owners use the evidence to investigate and plan the appropriate action.'],
    takeaway:'Follow the sequence, then explore each stage in detail below.',
    options:[],
    frames:[
      {title:'Discovery',body:'Collect observations from the discovery capabilities and bring the available datasets together in Cyber Hub. Check coverage as well as the data collected.',headline:'Bring the discovery sources together.',graphicLines:['Collect observations in Cyber Hub.','Make discovery coverage gaps visible.']},
      {title:'Evidence',body:'Preserve timestamped observations and derive measures using threat surface criteria. Evidence is collected every 24 hours.',headline:'Keep the facts and their time.',graphicLines:['Turn observations into measures.','Retain the 24-hour evidence period.']},
      {title:'Modelling',body:'Assign discovered servers to their ICT system and environments, including Production and Test. Align the system records and obtain the system owner\u2019s approval.',headline:'Give the evidence system context.',graphicLines:['Group servers by system and environment.','Confirm the model with the system owner.']},
      {title:'Compliance',body:'Apply each measure to the modelled servers. Calculate separate compliant and non-compliant results for each environment using its full server total.',headline:'Calculate each environment\u2019s scores.',graphicLines:['Assess each measure against the model.','Keep the environment and denominator clear.']},
      {title:'Remediation',body:'The ICT system owner investigates system compliance issues. Discovery tool owners address coverage gaps. Review subsequent evidence after taking action.',headline:'Give the next action to its owner.',graphicLines:['Investigate and plan the appropriate treatment.','Review the evidence after action.']}
    ]
  },
  {
    id:'discovery', title:'Discovery', number:'05.1', kicker:'Build the evidence foundation',
    lead:'You can only assess what discovery can see.',
    body:['Discovery capabilities collect information about the infrastructure and software supporting ICT systems. Together, they reveal configuration, lifecycle, connectivity and vulnerability evidence.','Datasets are collected in Cyber Hub, within the PAC Enterprise Data Warehouse on DPE and DSE. Gaps in discovery coverage leave gaps in TSAAT reports.'],
    takeaway:'Check coverage as well as the observations that were collected.',
    options:[
      {label:'Assets & software',title:'Identify infrastructure and software',body:'CMDB discovery identifies endpoints, software and cloud services. Software Asset Management adds lifecycle, support and version information.'},
      {label:'Connectivity',title:'Understand configuration and connections',body:'Network Topology Discovery describes network configuration. Network flow processing builds dynamic endpoint dependency maps. APM is another discovery capability.'},
      {label:'Cyber discovery',title:'Collect cyber security evidence',body:'Security Vulnerability Scanning and other cyber discovery provide vulnerability and event observations. Missing coverage remains a gap to investigate.'}
    ],
    frames:[
      {title:'Discover from multiple sources.',body:'Each discovery capability contributes a different part of the ICT system evidence.'},
      {title:'Collect the datasets in Cyber Hub.',body:'Bring the available discovery datasets together for modelling and assessment.'},
      {title:'Make coverage gaps visible.',body:'Available observations support assessment. Missing observations require a coverage investigation; they do not establish compliance.'}
    ]
  },
  {
    id:'evidence', title:'Evidence', number:'05.2', kicker:'Observations and measures',
    lead:'Turn timestamped observations into compliance assessment evidence.',
    body:['Discovery produces observable facts. TSAAT converts those observations into measures using threat surface criteria and stores the evidence in Cyber Hub.','Evidence is collected every 24 hours. Compliance scoring depends on discovery being enabled and ICT system modelling being completed.'],
    takeaway:'Keep the observation, the measure and its time together.',
    options:[
      {label:'Observations',title:'Combine two observations',body:'Observation 1: Server A has Windows Server 2016 installed. Observation 2: Windows Server 2016 is version N-25 in this illustrative example, where N is the latest version.'},
      {label:'Measures',title:'Apply the N-2+ criterion',body:'Server A has an operating system which is N-2+. Derive this measure from the installed operating system and its version relative to N, retaining both supporting observations.'},
      {label:'Daily evidence',title:'Record discovery and measure timestamps',body:'Keep who or what discovered the observations, the discovery timestamp and the measure timestamp with the evidence in Cyber Hub. Evidence is collected every 24 hours.'}
    ],
    frames:[
      {title:'Record two observations.',body:'Server A has Windows Server 2016 installed. In this example, Windows Server 2016 is N-25, where N is the latest version.'},
      {title:'Derive the N-2+ measure.',body:'Together, the observations establish the measure: Server A has an operating system which is N-2+.'},
      {title:'Keep a dated evidence record.',body:'Record discovered by, discovery timestamp and measure timestamp in Cyber Hub, preserving the observations and measure at the daily evidence cadence.'}
    ]
  },
  {
    id:'modelling', title:'ICT System Modelling', number:'05.3', kicker:'Give observations their system context',
    lead:'Connect discovered servers to an approved ICT System model.',
    body:['Assign discovered servers to the ICT systems and environments they support, including Production and Test. Record the system description and ownership in the appropriate system of record.','Align the model with security accreditation and architecture records. The ICT system owner approves the model as current and correct.'],
    takeaway:'A completed, owner-approved model gives discovery evidence meaning.',
    options:[
      {label:'Production',title:'Model the Production environment',body:'Identify the discovered servers that belong to the system’s Production environment. Their membership determines the assessment context.'},
      {label:'Test',title:'Keep the environment explicit',body:'Assign Test servers to their correct environment in the same ICT system. Keep the distinction visible when interpreting the evidence.'},
      {label:'Owner approval',title:'Confirm the model is current and correct',body:'Check the system description, ownership, architecture and accreditation records, then obtain approval from the ICT system owner.'}
    ],
    frames:[
      {title:'Assign the discovered servers.',body:'Group servers by the ICT system and environment they support.'},
      {title:'Align the system records.',body:'Connect the technical model to the system description, ownership, architecture and accreditation records.'},
      {title:'Confirm with the system owner.',body:'The ICT system owner approves the model as current and correct before it is used for assessment.'}
    ]
  },
  {
    id:'compliance', title:'Compliance', number:'05.4', kicker:'From evidence to ICT system scores',
    lead:'Score each measure within each ICT System/Environment.',
    body:['Use the dated evidence for ICT System B and group its modelled servers by environment: Production (D3 and D11) and Test (B-TST-01). Calculate a separate result for every environment and measure.','Use the same evidence period for each result. This example uses complete Day 1 / 06:00 records from Cyber Hub. Missing evidence remains a coverage gap.'],
    takeaway:'Compliance = compliant servers / total modelled servers in that environment \u00d7 100. Non-compliance uses failing servers / the same total \u00d7 100.',
    options:c1ComplianceExample.measures.map((measure,index)=>({label:measure.label,title:measure.title,body:measure.body,frames:c1ComplianceFrames(index)})),
    frames:[
      {title:'Use dated evidence',body:'Continue the preceding evidence period, with a timestamped observation for each modelled server and selected measure.'},
      {title:'Group servers by environment',body:'Use all modelled servers in the same ICT system and environment as the denominator for the selected measure.'},
      {title:'Calculate each environment score',body:'Show compliant and non-compliant counts and rates separately for Production and Test. Keep the measure and evidence period with the result.'}
    ]
  },
  {
    id:'remediation', title:'Remediation/Investigation', number:'05.5', kicker:'Turn assessment evidence into action',
    lead:'Give the finding to the owner who can act on it.',
    body:['TSAAT reports support investigation, prioritisation and treatment planning. ICT system owners initiate remediation to improve the compliance of their systems.','Discovery tool owners investigate and remediate discovery coverage gaps. The evidence also informs reinvestment, modernisation and decommissioning decisions.'],
    takeaway:'Resolve the issue, then review the subsequent evidence before concluding it is addressed.',
    options:[
      {label:'System owner',title:'Improve system compliance',body:'The ICT system owner investigates the evidence, prioritises findings and initiates treatment for the system.'},
      {label:'Discovery owner',title:'Improve discovery coverage',body:'The discovery tool owner investigates why evidence is missing and remediates the coverage gap.'},
      {label:'Next decision',title:'Use the evidence to plan treatment',body:'Consider remediation, reinvestment, modernisation or decommissioning using the assessment and the system’s context. Review subsequent evidence after action.'}
    ],
    frames:[
      {title:'Separate the issue from the evidence gap.',body:'A system compliance issue and a discovery coverage gap need different owners and actions.'},
      {title:'Assign investigation and treatment.',body:'The system owner addresses system compliance. The discovery tool owner addresses missing coverage.'},
      {title:'Review the evidence after action.',body:'Use subsequent timestamped evidence to support the next decision. An assigned action alone does not demonstrate improved compliance.'}
    ]
  }
];

const c1ArtTones={blue:'#8edcff',green:'#8ee4ba',amber:'#ffd09a',red:'#ffa69c',violet:'#c9bbf7',text:'#e1f1f2',muted:'#a8c4cf',line:'#385a68'};
function c1ArtText(x,y,lines,{size=22,color=c1ArtTones.text,anchor='start',weight=400,line=30}={}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="${size}" font-weight="${weight}" font-family="Segoe UI,Arial,sans-serif">${(Array.isArray(lines)?lines:[lines]).map((text,index)=>`<tspan x="${x}" dy="${index?line:0}">${safe(text)}</tspan>`).join('')}</text>`;
}
function c1ArtBox(x,y,w,h,tone,fill='#142f3b',extra='') {return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="13" fill="${fill}" stroke="${tone}" stroke-width="2" ${extra}/>`;}
function c1ArtLink(d,tone=c1ArtTones.blue,active=true) {return `<path d="${d}" fill="none" stroke="${tone}" stroke-width="2.5" opacity=".2"/>${active?`<path class="ov-flow-line" d="${d}" fill="none" stroke="${tone}" stroke-width="3" stroke-dasharray="5 12"/>`:''}`;}
function c1ArtServer(x,y,label,{failed=false,small=false,dim=false,software=true}={}) {
  const tone=failed?c1ArtTones.amber:c1ArtTones.blue,scale=small?.8:1;
  return `<g transform="translate(${x} ${y}) scale(${scale})" opacity="${dim?.32:1}"><rect x="-30" y="-42" width="60" height="78" rx="8" fill="${failed?'#44352b':'#173b49'}" stroke="${tone}" stroke-width="2.3"/><path d="M-30-16h60M-30 10h60M-20-28h25M-20-2h25M-20 23h25" stroke="${tone}" stroke-width="2" fill="none"/><circle cx="19" cy="-28" r="2" fill="${tone}"/><circle cx="19" cy="-2" r="2" fill="${tone}"/>${software?`<rect x="18" y="-57" width="42" height="29" rx="5" fill="#214756" stroke="${tone}" stroke-width="1.5"/><text x="39" y="-37" text-anchor="middle" fill="${tone}" font-size="16">SW</text>`:''}${failed?`<circle cx="-30" cy="-40" r="14" fill="#4c3229" stroke="${tone}" stroke-width="2"/><text x="-30" y="-33" text-anchor="middle" fill="${tone}" font-size="21" font-weight="700">!</text>`:''}${c1ArtText(0,65,label,{size:21,color:tone,anchor:'middle',weight:600})}</g>`;
}
function c1ArtPerson(x,y,label,tone=c1ArtTones.green) {return `<g transform="translate(${x} ${y})"><circle cy="-24" r="17" fill="#193b36" stroke="${tone}" stroke-width="2.5"/><path d="M-35 28V17C-35-16 35-16 35 17V28" fill="#193b36" stroke="${tone}" stroke-width="2.5"/>${c1ArtText(0,61,label,{size:20,color:tone,anchor:'middle',weight:600})}</g>`;}
function c1ArtSvg(inner,label,frame=0) {return `<svg class="ov-diagram c1-story-diagram" viewBox="0 0 1000 500" role="img" aria-label="${safe(label)}" focusable="false" data-c1-art-frame="${frame}"><rect width="1000" height="500" rx="14" fill="#102633"/>${inner}</svg>`;}

function c1DiscoveryArt(frame,option) {
  const t=c1ArtTones,labels=[['CMDB','discovery'],['Software Asset','Management'],['Network topology','discovery'],['Network flow','processing'],['Application','Performance','Monitoring'],['Vulnerability','scanning']];
  const focus=[[0,1],[2,3,4],[5]][option];
  const sources=labels.map((label,index)=>{const x=30+(index%2)*210,y=70+Math.floor(index/2)*120,on=focus.includes(index);return `<g opacity="${on?1:.43}">${c1ArtBox(x,y,190,96,on?t.blue:t.line)}${c1ArtText(x+95,y+(label.length===3?27:36),label,{size:20,anchor:'middle',line:28})}</g>`;}).join('');
  const capabilities=`<g class="c1-discovery-capabilities">${c1ArtBox(10,10,440,420,t.blue,'#102b39')}${c1ArtText(30,42,'DISCOVERY CAPABILITIES',{size:20,color:t.blue,weight:600})}${sources}</g>`;
  return c1ArtSvg(`${capabilities}${c1ArtLink('M450 245H508',t.blue,frame>0)}${c1ArtBox(508,150,215,190,t.green,'#163930')}${c1ArtText(615,203,'Cyber Hub',{size:30,color:t.green,anchor:'middle',weight:600})}${c1ArtText(615,246,['Discovery datasets','PAC Enterprise','Data Warehouse'],{size:19,anchor:'middle',line:27})}${c1ArtText(615,321,'DPE / DSE',{size:17,color:t.muted,anchor:'middle'})}${c1ArtLink('M723 245H778',t.green,frame===2)}<g opacity="${frame===2?1:.35}">${c1ArtBox(778,100,197,119,t.green)}${c1ArtText(877,144,['Available','observations'],{size:23,anchor:'middle',color:t.green,line:30})}${c1ArtBox(778,266,197,119,t.amber,'#393229','stroke-dasharray="6 5"')}${c1ArtText(877,310,['Coverage gap','Investigate'],{size:23,anchor:'middle',color:t.amber,line:30})}</g>${c1ArtText(500,464,'Missing evidence leaves a reporting gap.',{size:23,color:t.muted,anchor:'middle'})}`,
    `Illustrative discovery flow. Six discovery capabilities are grouped in one box with a single connection to Cyber Hub. ${['Asset and software sources','Connectivity sources','Cyber discovery'][option]} are highlighted. ${c1ChapterContent.find(c=>c.id==='discovery').frames[frame].body}`,frame);
}

function c1ModellingArt(frame,option) {
  const t=c1ArtTones;
  return c1ArtSvg(`${c1ArtText(30,35,'DISCOVERED SERVERS',{size:18,color:t.blue,weight:600})}${c1ArtBox(25,65,390,365,t.line,'#102d3b')}${c1ArtBox(45,90,350,145,option===0?t.green:t.line,'#143431')}${c1ArtText(65,119,'Production',{size:21,color:t.green,weight:600})}${c1ArtServer(135,168,'D3',{small:true,dim:option===1})}${c1ArtServer(305,168,'D11',{small:true,dim:option===1})}${c1ArtBox(45,260,350,145,option===1?t.violet:t.line,'#252c3c')}${c1ArtText(65,289,'Test',{size:21,color:t.violet,weight:600})}${c1ArtServer(220,338,'B-TST-01',{small:true,dim:option===0})}${c1ArtLink('M415 245H475',t.green,frame>=1)}${c1ArtBox(475,100,260,300,option===2?t.green:t.line,'#15342f')}${c1ArtText(605,145,'ICT System B',{size:28,color:t.green,anchor:'middle',weight:600})}<path d="M495 167H715" stroke="${t.line}"/>${c1ArtText(500,205,['System description','Recorded ownership','Architecture records','Accreditation records'],{size:21,line:43})}${c1ArtLink('M735 245H800',t.green,frame===2)}<g opacity="${frame===2?1:.4}">${c1ArtPerson(880,205,'System owner')}${c1ArtBox(791,320,184,70,t.green,'#1d4237')}${c1ArtText(883,350,['Current and correct','Model approved'],{size:18,color:t.green,anchor:'middle',line:25})}</g>${c1ArtText(500,471,'Illustrative membership: model the system and its environments.',{size:21,color:t.muted,anchor:'middle'})}`,
    `Illustrative ICT System B model, with D3 and D11 in Production and the additional example server B-TST-01 in Test. ${c1ChapterContent.find(c=>c.id==='modelling').options[option].title}. ${c1ChapterContent.find(c=>c.id==='modelling').frames[frame].body}`,frame);
}

function c1EvidenceArt(frame,option) {
  const t=c1ArtTones,tone=[t.blue,t.amber,t.green][option];
  const columns=[
    {x:30,title:'Observations',lines:[['Observation 1',t.blue],['Server A has Windows',t.text],['Server 2016 installed.',t.text],['Observation 2',t.blue],['Windows Server 2016',t.text],['is version N-25.',t.text],['N = latest version',t.muted]]},
    {x:365,title:'Measure',lines:[['Server A has an',t.text],['operating system',t.text],['which is N-2+.',t.amber],['',t.text],['Based on both',t.muted],['observations',t.muted]]},
    {x:700,title:'Dated evidence',lines:[['Discovered by',t.green],['Discovery source recorded',t.text],['Discovery timestamp',t.green],['Day 1 / 06:00',t.text],['Measure timestamp',t.green],['Day 1 / 06:05',t.text],['Stored in Cyber Hub',t.muted]]}
  ];
  const boxes=columns.map((column,index)=>`<g opacity="${frame>=index?1:.35}">${c1ArtBox(column.x,105,270,300,index===option?tone:t.line,index===2?'#15372f':'#142f3b')}${c1ArtText(column.x+18,145,column.title,{size:27,color:index===option?tone:t.text,weight:600})}<path d="M${column.x+18} 166H${column.x+252}" stroke="${t.line}"/>${column.lines.map(([line,color],i)=>c1ArtText(column.x+18,199+i*28,line,{size:19,color})).join('')}</g>`).join('');
  return c1ArtSvg(`${c1ArtText(30,42,'OBSERVATIONS \u2192 MEASURE \u2192 DATED EVIDENCE',{size:20,color:t.blue,weight:600})}${c1ArtLink('M300 250H365',t.blue,frame>=1)}${c1ArtLink('M635 250H700',t.green,frame===2)}${boxes}<path d="M80 437H920" stroke="${t.line}" stroke-width="2"/>${[0,1,2].map((i)=>`<circle cx="${80+i*420}" cy="437" r="7" fill="${frame===2?t.green:t.line}"/>${c1ArtText(80+i*420,474,['Day 1','+24 hours','+48 hours'][i],{size:20,color:t.muted,anchor:'middle'})}`).join('')}${c1ArtText(500,80,'Illustrative version relationship and timestamps',{size:18,color:t.muted,anchor:'middle'})}`,
    `Illustrative evidence pipeline. Observation 1: Server A has Windows Server 2016 installed. Observation 2: Windows Server 2016 is N-25, where N is the latest version. Measure: Server A has an operating system which is N-2+. Dated evidence records discovered by, discovery timestamp and measure timestamp in Cyber Hub. ${c1ChapterContent.find(c=>c.id==='evidence').options[option].title}. ${c1ChapterContent.find(c=>c.id==='evidence').frames[frame].body}`,frame);
}

function c1ComplianceArt(frame,option) {
  const t=c1ArtTones,example=c1ComplianceExample,measure=example.measures[option]||example.measures[0],results=c1ComplianceResults(option);
  const records=example.environments.flatMap(environment=>environment.servers);
  const evidence=`<g data-c1-compliance-evidence="true" role="group" aria-label="Dated evidence from Cyber Hub">${c1ArtBox(20,100,270,330,t.blue,'#153440')}${c1ArtText(42,137,example.source,{size:27,color:t.blue,weight:600})}${c1ArtText(42,169,example.period,{size:20,color:t.muted})}${records.map((id,index)=>{const y=211+index*62,record=measure.records[id],tone=record?.status==='compliant'?t.green:t.amber;return `${c1ArtText(42,y,id,{size:21,color:t.text,weight:600})}${c1ArtText(42,y+27,record?.observation||'Missing evidence',{size:20,color:tone})}${index<records.length-1?`<path d="M42 ${y+39}H268" stroke="${t.line}"/>`:''}`;}).join('')}${c1ArtText(42,408,'Illustrative records',{size:18,color:t.muted})}</g>`;
  const model=`<g opacity="${frame>=1?1:.3}" data-c1-compliance-model="true" role="group" aria-label="ICT System B modelled servers by environment">${results.map((environment,index)=>{const y=index?275:100,tone=index?t.violet:t.green,positions=environment.servers.length===2?[411,567]:[490];return `<g data-c1-model-environment="${environment.id}">${c1ArtBox(340,y,300,155,tone,index?'#252c3c':'#16372f')}${c1ArtText(360,y+32,`${environment.name} \u00b7 total ${environment.total}`,{size:22,color:tone,weight:600})}${environment.servers.map((id,serverIndex)=>c1ArtServer(positions[serverIndex],y+84,id,{small:true,software:false,failed:measure.records[id]?.status==='non-compliant'})).join('')}</g>`;}).join('')}</g>`;
  const scores=`<g opacity="${frame===2?1:.3}">${results.map((environment,index)=>{const y=index?275:100;const positive=environment.complianceRate===null?'Coverage gap':`${environment.compliant} / ${environment.total} = ${environment.complianceRate}%`,negative=environment.noncomplianceRate===null?'Coverage gap':`${environment.noncompliant} / ${environment.total} = ${environment.noncomplianceRate}%`;return `<g data-c1-score-environment="${environment.id}" role="group" aria-label="${environment.name} compliance result">${c1ArtBox(690,y,290,155,t.green,'#18372f')}${c1ArtText(710,y+32,environment.name,{size:24,color:t.green,weight:600})}${c1ArtText(710,y+72,`Compliant: ${positive}`,{size:21,color:t.text})}${c1ArtText(710,y+108,`Non-compliant: ${negative}`,{size:19,color:t.amber})}${c1ArtText(710,y+138,environment.missing?`${environment.missing} missing evidence`:'Complete evidence',{size:17,color:t.muted})}</g>`;}).join('')}</g>`;
  const heading=`${c1ArtText(30,35,`${example.system} \u00b7 ${measure.label}`,{size:27,color:t.green,weight:600})}${c1ArtText(30,72,'01 / DATED EVIDENCE',{size:17,color:t.blue,weight:600})}${c1ArtText(350,72,'02 / MODELLED SERVERS',{size:17,color:frame>=1?t.green:t.muted,weight:600})}${c1ArtText(700,72,'03 / ENVIRONMENT SCORES',{size:17,color:frame===2?t.green:t.muted,weight:600})}`;
  const summary=results.map(environment=>`${environment.name}: ${environment.compliant} of ${environment.total} compliant, ${environment.complianceRate===null?'coverage gap':environment.complianceRate+' percent'}; ${environment.noncompliant} of ${environment.total} non-compliant, ${environment.noncomplianceRate===null?'coverage gap':environment.noncomplianceRate+' percent'}.`).join(' ');
  return c1ArtSvg(`${heading}${evidence}${c1ArtLink('M290 265H315V177.5H340M315 265V352.5H340',t.blue,frame>=1)}${model}${c1ArtLink('M640 177.5H690',t.green,frame===2)}${c1ArtLink('M640 352.5H690',t.green,frame===2)}${scores}${c1ArtText(500,461,'Compliance = compliant servers / total modelled servers in that environment \u00d7 100',{size:19,color:t.muted,anchor:'middle'})}${c1ArtText(500,488,'Non-compliance uses failing servers / the same total. Missing evidence remains a coverage gap.',{size:17,color:t.muted,anchor:'middle'})}`,
    `${example.system}. ${measure.label}. Illustrative evidence from ${example.source}, ${example.period}. ${summary} Each score belongs to this ICT system, environment, measure and evidence period.`,frame);
}

function c1RemediationArt(frame,option) {
  const t=c1ArtTones,dimSystem=option===1,dimDiscovery=option===0;
  return c1ArtSvg(`${c1ArtText(30,37,'FOLLOW THE EVIDENCE TO THE RIGHT OWNER',{size:20,color:t.green,weight:600})}<g opacity="${dimSystem?.4:1}">${c1ArtBox(25,84,265,130,t.amber,'#39332a')}${c1ArtText(158,125,['System compliance','issue'],{size:25,color:t.amber,anchor:'middle',line:32})}${c1ArtLink('M290 149H405',t.amber,frame>=1)}${c1ArtPerson(470,139,'ICT system owner',t.green)}</g><g opacity="${dimDiscovery?.4:1}">${c1ArtBox(25,284,265,130,t.blue,'#173543','stroke-dasharray="6 5"')}${c1ArtText(158,326,['Discovery coverage','gap'],{size:25,color:t.blue,anchor:'middle',line:32})}${c1ArtLink('M290 349H405',t.blue,frame>=1)}${c1ArtPerson(470,339,'Discovery tool owner',t.blue)}</g>${c1ArtLink('M535 149H605V249H680',t.green,frame===2)}${c1ArtLink('M535 349H605V249H680',t.blue,frame===2)}<g opacity="${frame===2?1:.35}">${c1ArtBox(680,110,295,280,t.green,'#17362f')}${c1ArtText(827,157,'Next decision',{size:29,color:t.green,anchor:'middle',weight:600})}${c1ArtText(707,205,['Investigate and prioritise','Plan and take action','Review later evidence'],{size:22,line:46})}${c1ArtText(827,365,'Dated follow-up',{size:20,color:t.muted,anchor:'middle'})}</g>${c1ArtText(500,470,'An assigned action is not evidence that the issue is resolved.',{size:22,color:t.muted,anchor:'middle'})}`,
    `Illustrative investigation and remediation ownership. A system compliance issue goes to the ICT system owner; a discovery coverage gap goes to the discovery tool owner. ${c1ChapterContent.find(c=>c.id==='remediation').options[option].title}. ${c1ChapterContent.find(c=>c.id==='remediation').frames[frame].body}`,frame);
}

function c1NoncomplianceArt(frame,option) {
  const t=c1ArtTones,chapter=c1ChapterContent.find(c=>c.id==='noncompliance'),selected=chapter.options[option];
  const scenario=[
    {tone:t.amber,evidence:['Finding F-01 / software','Discovery source','Observation timestamp','D3 / ICT System B'],action:['Investigate vulnerability','and plan remediation']},
    {tone:t.violet,evidence:['ATO / DIIS records','Recorded dates','Current, expired, missing','ICT System B'],action:['Confirm system records','and address the status']},
    {tone:t.amber,evidence:['Discovered OS: N-2+','Support information','Observation timestamp','D3 / ICT System B'],action:['Investigate OS version','and support treatment']},
    {tone:t.blue,evidence:['Tool deployment','Tool configuration','Missing discovery data','ICT system coverage'],action:['Remediate deployment','and configuration']}
  ][option];
  const title=c1ArtText(30,38,selected.label,{size:26,color:scenario.tone,weight:600});
  const conditionFrame=c1ArtBox(25,112,290,289,scenario.tone,option===1?'#282c3f':option===3?'#143542':'#373027');
  let condition='';
  if(option===0) {
    condition=conditionFrame+c1ArtText(170,150,'Server vulnerability',{size:24,color:t.amber,anchor:'middle',weight:600})+c1ArtBox(64,173,212,52,t.amber,'#44332b')+c1ArtText(170,207,'Finding F-01',{size:23,color:t.amber,anchor:'middle'})+c1ArtServer(170,299,'D3',{failed:true})+c1ArtText(170,390,'Installed software',{size:18,color:t.muted,anchor:'middle'});
  } else if(option===1) {
    condition=conditionFrame+c1ArtText(170,151,'ICT System B records',{size:23,color:t.violet,anchor:'middle',weight:600})+c1ArtBox(48,174,244,87,t.line,'#1b2c3b')+c1ArtText(66,206,'ATO status',{size:22,color:t.text})+c1ArtText(66,242,'Expired',{size:24,color:t.amber,weight:600})+c1ArtBox(48,280,244,87,t.line,'#1b2c3b')+c1ArtText(66,312,'DIIS status',{size:22,color:t.text})+c1ArtText(66,348,'Missing',{size:24,color:t.amber,weight:600});
  } else if(option===2) {
    condition=conditionFrame+c1ArtText(170,150,'Operating system',{size:24,color:t.amber,anchor:'middle',weight:600})+c1ArtText(170,191,'Version N-2+',{size:29,color:t.text,anchor:'middle',weight:600})+c1ArtText(170,229,'No longer supported',{size:22,color:t.amber,anchor:'middle'})+c1ArtServer(170,312,'D3',{failed:true,small:true,software:false});
  } else {
    condition=conditionFrame+c1ArtText(170,151,'Discovery coverage',{size:24,color:t.blue,anchor:'middle',weight:600})+c1ArtBox(48,174,244,87,t.blue,'#183c49','stroke-dasharray="6 5"')+c1ArtText(66,206,'Discovery tool A',{size:21,color:t.text})+c1ArtText(66,242,'Not deployed',{size:23,color:t.amber,weight:600})+c1ArtBox(48,280,244,87,t.blue,'#183c49','stroke-dasharray="6 5"')+c1ArtText(66,312,'Discovery tool B',{size:21,color:t.text})+c1ArtText(66,348,'Not configured',{size:23,color:t.amber,weight:600});
  }
  const evidence=`<g opacity="${frame>=1?1:.45}">
    <circle cx="520" cy="166" r="43" fill="#16372f" stroke="${t.green}" stroke-width="2"/>
    <g transform="translate(520 166) scale(.68)">${c1ProcessGlyph(1,t.green)}</g>
    ${c1ArtText(520,246,'Check the evidence',{size:25,color:t.green,anchor:'middle',weight:600})}
    ${c1ArtText(520,285,scenario.evidence,{size:20,line:31,anchor:'middle'})}
  </g>`;
  const owner=option===3?'Discovery tool owner':'ICT system owner';
  const action=`<g opacity="${frame===2?1:.32}">${c1ArtPerson(847,236,owner,option===3?t.blue:t.green)}${c1ArtBox(719,327,256,74,t.green,'#1b3d33')}${c1ArtText(847,356,scenario.action,{size:20,color:t.green,anchor:'middle',line:28})}</g>`;
  const stepLabels=[['01 / CONDITION',170],['02 / EVIDENCE',520],['03 / ACTION',847]].map(([label,x],index)=>c1ArtText(x,83,label,{size:17,color:frame===index?scenario.tone:t.muted,anchor:'middle',weight:600})).join('');
  const route=(d,color,active)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" opacity=".24"/>${active?`<path class="c1-investigation-trace" d="${d}" fill="none" stroke="${color}" stroke-width="3" pathLength="1" stroke-dasharray="1"/>`:''}`;
  const routes=route('M315 267C392 267 394 166 477 166',scenario.tone,frame>=1)
    +route('M563 166C673 166 711 236 805 236',t.green,frame===2);
  return c1ArtSvg(`${title}${stepLabels}${routes}${condition}${evidence}${action}${c1ArtText(500,459,'Illustrative conditions and records; validate before assigning treatment.',{size:20,color:t.muted,anchor:'middle'})}`,
    `${selected.label}. Illustrative example. ${selected.frames[frame].body}`,frame);
}

function c1ProcessGlyph(index,tone) {
  const shapes=[
    '<circle r="15"/><path d="M0-15V0L11 8M-21-22-11-10M20-21 10-10M-2 18v12"/><rect x="-39" y="-38" width="23" height="18" rx="3"/><rect x="17" y="-37" width="23" height="18" rx="3"/><rect x="-14" y="29" width="27" height="17" rx="3"/>',
    '<path d="M-31-23v-13h52v11M-23-15v-13h52v55H18"/><rect x="-36" y="-20" width="53" height="62" rx="5"/><path d="M-25-7H6M-25 5H6M-25 17H-7"/><circle cx="29" cy="27" r="17"/><path d="M29 17v11l8 5"/>',
    '<rect x="-27" y="-37" width="54" height="25" rx="4"/><path d="M0-12V4M-31 13V4h62v9"/><rect x="-46" y="13" width="30" height="31" rx="4"/><rect x="16" y="13" width="30" height="31" rx="4"/><path d="M-40 24h17M-40 33h17M23 24h17M23 33h17"/>',
    '<rect x="-42" y="-36" width="84" height="77" rx="5"/><path d="M-42-10h84M-42 16h84M-7-36v77M3-24h27M3 3h15M3 29h27m-35-30 5 5 10-11m-15 33 5 5 10-11"/>',
    '<circle cx="-16" cy="-21" r="14"/><path d="M-43 37V21c0-29 48-29 48 0v16"/><rect x="14" y="-27" width="32" height="60" rx="5"/><path d="m21-11 4 4 10-10m-14 25 4 4 10-10m-14 25 4 4 10-10"/>'
  ];
  return `<g fill="none" stroke="${tone}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">${shapes[index]}</g>`;
}
function c1ProcessArt(frame=0) {
  const process=c1ChapterContent.find(chapter=>chapter.id==='process');
  frame=Math.max(0,Math.min(process.frames.length-1,Math.floor(Number(frame)||0)));
  const t=c1ArtTones,current=process.frames[frame],tones=[t.blue,t.violet,t.green,t.amber,t.green],centres=[100,300,500,700,900];
  const routes=centres.slice(0,-1).map((x,index)=>`<g data-c1-process-connection="${index}" data-complete="${index<frame}">${c1ArtLink(`M${x+63} 170H${centres[index+1]-63}`,index<frame?t.green:t.line,index<frame)}<path d="m${centres[index+1]-74} 163 9 7-9 7" fill="none" stroke="${index<frame?t.green:t.line}" stroke-width="2.5"/></g>`).join('');
  const nodes=process.frames.map((stage,index)=>{const completed=index<frame,active=index===frame,tone=active?tones[index]:completed?t.green:t.muted,status=completed?'complete':active?'current':'upcoming',x=centres[index];return `<g data-c1-process-stage="${index}" data-stage-status="${status}" opacity="${completed||active?1:.45}"><title>Stage ${index+1}: ${safe(stage.title)}; ${status}</title>${c1ArtText(x,81,String(index+1).padStart(2,'0'),{size:20,color:tone,anchor:'middle',weight:600})}${active?`<circle cx="${x}" cy="170" r="69" fill="${tone}" opacity=".08"/><circle cx="${x}" cy="170" r="64" fill="none" stroke="${tone}" stroke-width="1.4" opacity=".55"/>`:''}<circle cx="${x}" cy="170" r="57" fill="${active?'#1b3e3e':completed?'#153a31':'#152d3a'}" stroke="${tone}" stroke-width="${active?3:1.7}"/><g transform="translate(${x} 168) scale(.83)">${c1ProcessGlyph(index,tone)}</g>${completed?`<circle cx="${x+43}" cy="130" r="13" fill="#174534" stroke="${t.green}" stroke-width="1.7"/><path d="m${x+37} 130 4 4 8-9" fill="none" stroke="${t.green}" stroke-width="2.4"/>`:''}${c1ArtText(x,262,stage.title,{size:24,color:active?t.text:tone,anchor:'middle',weight:600})}${c1ArtText(x,290,completed?'Complete':active?'Current stage':'Next',{size:17,color:tone,anchor:'middle'})}</g>`;}).join('');
  const detail=`${c1ArtLink(`M${centres[frame]} 303V329`,tones[frame],true)}${c1ArtBox(35,330,930,130,tones[frame],'#15313c')}<path d="M234 350V440" stroke="${t.line}"/>${c1ArtText(135,371,'STAGE '+(frame+1),{size:17,color:tones[frame],anchor:'middle',weight:600})}${c1ArtText(135,410,current.title,{size:24,color:t.text,anchor:'middle',weight:600})}${c1ArtText(258,368,current.headline,{size:27,color:tones[frame],weight:600})}${c1ArtText(258,405,current.graphicLines,{size:22,color:t.text,line:29})}`;
  return c1ArtSvg(`${c1ArtText(30,34,'TSAAT PROCESS',{size:19,color:t.green,weight:600})}${c1ArtText(970,34,`STEP ${frame+1} OF ${process.frames.length}`,{size:18,color:t.muted,anchor:'end'})}${routes}${nodes}${detail}`,
    `TSAAT Process: Discovery, Evidence, Modelling, Compliance, Remediation. Stage ${frame+1} of ${process.frames.length}: ${current.title}. ${current.body} ${frame?process.frames.slice(0,frame).map(stage=>stage.title).join(', ')+' shown as completed.':''}`,frame).replace('c1-story-diagram','c1-story-diagram c1-process-diagram');
}

function c1GovernanceArt(frame) {
  const phases=[
    {x:55,color:'#65d7ee',title:'DCT Discovery & Modelling',rows:[[100,'DCT networks','discovered'],[193,'ICT system identified','in DIIS and discovered'],[286,'ICT system modelling','and APM alignment'],[379,'Cyber discovery tool','coverage enforced']]},
    {x:380,color:'#8cb9ff',title:'Compliance Measures Calculated',rows:[[100,'Controls and measures mapped','to CMDB asset types'],[239,'Evidence collected from','system of record discovery tools'],[379,'Measures assessed across','all CMDB asset types']]},
    {x:705,color:'#88e3ad',title:'Findings Reported',rows:[[100,'Findings recorded','every 24 hours'],[239,'Findings rolled up by','network and ICT system'],[379,'Remediation workloads initiated','to reduce the DCT threat surface']]}
  ];
  const route=(d,phase)=>`<path d="${d}" fill="none" stroke="${phases[phase].color}" stroke-width="2.5" marker-end="url(#gov-arrow)"/>${phase===frame?`<path class="gov-pulse" d="${d}" pathLength="1" fill="none" stroke="white" stroke-width="3" stroke-dasharray=".16 .84"/>`:''}`;
  let art='<defs><marker id="gov-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#aed6dc"/></marker></defs>';
  phases.forEach(({x,color,title,rows},phase)=>{
    art+=c1ArtBox(x,25,245,52,color,phase===frame?'#244557':'#142c37')+c1ArtText(x+122,58,title,{size:15,color,weight:600,anchor:'middle'});
    rows.forEach(([y,...lines],index)=>{
      if(index)art+=route(`M${x+122} ${rows[index-1][0]+70}V${y}`,phase);
      art+=c1ArtBox(x,y,245,70,phase===frame?color:'#40606a','#152e39')+c1ArtText(x+122,y+30,lines,{size:16,line:21,anchor:'middle'});
    });
  });
  art+=route('M55 414H25V228H55',0)+route('M300 321H340V135H380',1)+route('M625 414H665V135H705',2);
  return c1ArtSvg(art,phases[frame].title+'. '+c1ChapterContent.find(c=>c.id==='governance').frames[frame].body,frame);
}

function c1ChapterArt(id,frame=0,option=0) {
  const chapter=c1ChapterContent.find(chapter=>chapter.id===id),frameCount=chapter?.frames.length||3;
  frame=Math.max(0,Math.min(frameCount-1,Math.floor(Number(frame)||0)));
  const optionCount=Math.max(1,chapter?.options.length||0);
  option=Math.max(0,Math.min(optionCount-1,Math.floor(Number(option)||0)));
  const render={governance:c1GovernanceArt,process:c1ProcessArt,discovery:c1DiscoveryArt,modelling:c1ModellingArt,evidence:c1EvidenceArt,compliance:c1ComplianceArt,remediation:c1RemediationArt,noncompliance:c1NoncomplianceArt};
  return (render[id]||c1NoncomplianceArt)(frame,option);
}

function c1HeroArt() {
  const t=c1ArtTones;
  const route=(id,d,tone,{arrow=false}={})=>`<g class="c1-hero-route" data-c1-hero-route="${id}" fill="none"><path d="${d}" stroke="${tone}" stroke-width="1.5" opacity=".27"/><path class="ov-flow-line" d="${d}" stroke="${tone}" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="4 12"${arrow?' marker-end="url(#c1-hero-arrow)"':''}/></g>`;
  const node=(id,title,body)=>`<g class="c1-hero-node" data-c1-hero-node="${id}"><title>${safe(title)}</title>${body}</g>`;
  const signal=(x,y,tone,delay)=>`<circle class="c1-hero-signal" cx="${x}" cy="${y}" r="3.6" fill="${tone}" style="--c1-signal-delay:${delay}s"/>`;
  const server=(x,y,label)=>`<g transform="translate(${x} ${y})"><rect x="-14" y="-22" width="28" height="38" rx="4" fill="#21463e" stroke="${t.green}" stroke-width="1.7"/><path d="M-14-9h28M-14 4h28M-8-16h12M-8-2h12M-8 10h12" fill="none" stroke="${t.green}" stroke-width="1.5"/><rect x="6" y="-29" width="27" height="20" rx="4" fill="#1b4050" stroke="${t.blue}" stroke-width="1.4"/><text x="19.5" y="-15" text-anchor="middle" fill="${t.blue}" font-size="11" font-family="Segoe UI,Arial,sans-serif">SW</text>${c1ArtText(0,37,label,{size:15,color:t.text,anchor:'middle'})}</g>`;
  const system=node('system','An owner-approved ICT system model groups Production and Test servers with installed software.',`${c1ArtBox(255,15,250,151,t.green,'#143b32')}${c1ArtText(380,48,'ICT system',{size:23,color:t.green,anchor:'middle',weight:600})}${c1ArtText(380,72,'Owner-approved model',{size:15,color:t.muted,anchor:'middle'})}<path d="M380 79V88H326V96M380 88H426V96" fill="none" stroke="${t.green}" stroke-width="1.3"/>${server(326,113,'Production')}${server(426,113,'Test')}${signal(485,35,t.green,0)}`);
  const finding=node('finding','Illustrative vulnerability finding F-01 provides evidence about software on a server.',`${c1ArtText(112,39,'Vulnerability finding',{size:17,color:t.amber,anchor:'middle',weight:600})}<g transform="translate(112 90)"><rect x="-32" y="-25" width="64" height="50" rx="9" fill="#203747" stroke="${t.blue}" stroke-width="1.7"/><path d="M-22-13h44" stroke="${t.blue}" opacity=".55"/><text y="13" text-anchor="middle" fill="${t.blue}" font-size="22" font-family="Consolas,monospace">SW</text><circle cx="34" cy="-24" r="17" fill="#4a342b" stroke="${t.amber}" stroke-width="1.8"/><text x="34" y="-17" text-anchor="middle" fill="${t.amber}" font-size="23" font-weight="600">!</text></g>${c1ArtText(112,147,'Finding F-01',{size:19,color:t.amber,anchor:'middle'})}`);
  const software=node('software','Installed software shows the software version and patch level.',`${c1ArtText(644,39,'Installed software',{size:17,color:t.blue,anchor:'middle',weight:600})}<g transform="translate(644 88)"><path d="M-34-21 0-40 34-21 0-2Z" fill="#244b5f" stroke="${t.blue}" stroke-width="1.7"/><path d="m-34-8 34 19 34-19m-68 14 34 19 34-19" fill="none" stroke="${t.blue}" stroke-width="1.7"/><path d="m-13-25-7 5 7 5m26-10 7 5-7 5m-10 10 6-20" fill="none" stroke="#d4f3ff" stroke-width="1.7" stroke-linecap="round"/></g>${c1ArtText(644,147,'Software Version/Patch level',{size:16,color:t.blue,anchor:'middle'})}${signal(694,92,t.blue,.8)}`);
  const sam=node('sam','Software Asset Management (SAM) adds software lifecycle, version and support records.',`<g transform="translate(111 269)"><circle r="37" fill="#133342" stroke="${t.blue}" stroke-width="1.7"/><rect x="-20" y="-23" width="40" height="47" rx="5" fill="#1b4050" stroke="${t.blue}" stroke-width="1.8"/><rect x="-11" y="-28" width="22" height="10" rx="3" fill="#245064" stroke="${t.blue}" stroke-width="1.6"/><path d="M-11-7h22M-11 2H3M-11 11H0m6 3 5 5 10-12" fill="none" stroke="${t.blue}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>${c1ArtText(111,326,['Software Asset','Management (SAM)'],{size:18,color:t.blue,anchor:'middle',line:23})}`);
  const assets=node('assets','Asset Management identifies and tracks discovered assets.',`<g transform="translate(645 205)"><circle r="30" fill="#262e41" stroke="${t.violet}" stroke-width="1.7"/><path d="M-17-13 0-23 17-13V9L0 19-17 9Z" fill="#333a52" stroke="${t.violet}" stroke-width="1.6" stroke-linejoin="round"/><path d="m-17-13 17 10 17-10M0-3v22" fill="none" stroke="${t.violet}" stroke-width="1.5"/><path d="M12 7h16v13H12Z" fill="#262e41" stroke="${t.violet}" stroke-width="1.5"/><path d="M16 11h8m-8 5h5" stroke="${t.violet}" stroke-width="1.4"/></g>${c1ArtText(645,255,'Asset Management',{size:18,color:t.violet,anchor:'middle'})}`);
  const coverage=node('coverage','Unknown or missing discovery observations remain coverage gaps for investigation.',`<g transform="translate(645 310)"><circle r="30" fill="#2c3337" stroke="${t.amber}" stroke-width="1.8" stroke-dasharray="4 5"/><text y="11" text-anchor="middle" fill="${t.amber}" font-size="36" font-family="Segoe UI,Arial,sans-serif">?</text></g>${c1ArtText(645,359,'Coverage gaps',{size:20,color:t.amber,anchor:'middle'})}${c1ArtText(645,378,'Missing discovery',{size:14,color:t.muted,anchor:'middle'})}${signal(684,283,t.amber,1.6)}`);
  const hub=node('tsaat','TSAAT brings observations together in the context of an ICT system.',`<g class="c1-hero-halo"><circle cx="380" cy="258" r="81" fill="#3ca994" opacity=".05"/><circle cx="380" cy="258" r="74" fill="none" stroke="#79dcca" stroke-width="1.1" opacity=".25"/></g><circle cx="380" cy="258" r="59" fill="#12383c" stroke="#89dfcb" stroke-width="1.9"/><circle cx="380" cy="258" r="52" fill="none" stroke="#89dfcb" opacity=".16"/>${c1ArtText(380,256,'TSAAT',{size:29,color:'#e2fff5',anchor:'middle',weight:600})}${c1ArtText(380,279,'Context Aware',{size:14,color:'#afd8cd',anchor:'middle'})}`);
  const evidence=node('evidence','Timestamped observations and measures form the evidence used for assessment.',`<g transform="translate(140 415)"><circle r="30" fill="#173a49" stroke="${t.blue}" stroke-width="1.6"/><rect x="-14" y="-18" width="27" height="36" rx="3" fill="none" stroke="${t.blue}" stroke-width="1.7"/><path d="M-8-9H7M-8-1H7M-8 7h9" fill="none" stroke="${t.blue}" stroke-width="1.5"/><circle cx="16" cy="15" r="10" fill="#173a49" stroke="${t.blue}" stroke-width="1.5"/><path d="M16 9v7l4 3" fill="none" stroke="${t.blue}" stroke-width="1.5"/></g>${c1ArtText(140,467,'Evidence',{size:23,color:t.blue,anchor:'middle',weight:600})}${c1ArtText(140,491,'Observations + measures',{size:14,color:t.muted,anchor:'middle'})}`);
  const compliance=node('compliance','Compliance scores are calculated by environment and measure using the modelled server totals.',`<g transform="translate(380 415)"><circle r="30" fill="#3a3229" stroke="${t.amber}" stroke-width="1.6"/><rect x="-18" y="-17" width="36" height="34" rx="3" fill="none" stroke="${t.amber}" stroke-width="1.6"/><path d="M-18-5h36M-18 6h36M-5-17v34M1-11h10M1 1h7M1 11h10" fill="none" stroke="${t.amber}" stroke-width="1.5"/></g>${c1ArtText(380,467,'Compliance',{size:23,color:t.amber,anchor:'middle',weight:600})}${c1ArtText(380,490,['By environment','and measure'],{size:14,color:t.muted,anchor:'middle',line:19})}`);
  const action=node('action','ICT system owners and discovery tool owners investigate and remediate the relevant findings or coverage gaps.',`<g transform="translate(620 415)"><circle r="30" fill="#173c31" stroke="${t.green}" stroke-width="1.6"/><circle cx="-7" cy="-9" r="8" fill="none" stroke="${t.green}" stroke-width="1.7"/><path d="M-21 18V11c0-17 26-17 26 0v7m5-20 5 5 10-12" fill="none" stroke="${t.green}" stroke-width="1.8" stroke-linecap="round"/></g>${c1ArtText(620,467,'Owner action',{size:23,color:t.green,anchor:'middle',weight:600})}${c1ArtText(620,491,'Investigate / remediate',{size:14,color:t.muted,anchor:'middle'})}`);
  const routes=[route('model','M380 166V197',t.green),route('finding','M153 113C231 133 249 210 326 234',t.amber),route('software','M608 88C534 88 510 198 434 236',t.blue),route('sam','M148 269C215 285 253 263 321 260',t.blue),route('assets','M615 205C560 205 500 247 439 247',t.violet),route('coverage','M439 269C504 267 560 286 615 310',t.amber),route('evidence','M345 306C310 380 140 350 140 385',t.blue),route('assessment','M171 415H349',t.blue,{arrow:true}),route('treatment','M411 415H589',t.green,{arrow:true})].join('');
  return `<svg class="ov-diagram c1-hero-diagram" viewBox="0 0 760 560" role="img" aria-label="Illustrative TSAAT v2.0 model combining the connected cyber terrain with the assessment process. An owner-approved ICT system groups Production and Test servers with installed software. Vulnerability finding F-01, installed software, Software Asset Management (SAM), Asset Management and coverage gaps connect to TSAAT system context. Evidence flows into compliance scores by environment and measure, then owner investigation and remediation. Evidence and scores are timestamped every 24 hours." focusable="false"><defs><radialGradient id="c1-hero-merge-glow"><stop stop-color="#67cfb5" stop-opacity=".14"/><stop offset="1" stop-color="#67cfb5" stop-opacity="0"/></radialGradient><marker id="c1-hero-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 8 4 0 8Z" fill="#87cdbb"/></marker></defs><ellipse cx="380" cy="267" rx="344" ry="245" fill="url(#c1-hero-merge-glow)"/><g fill="none" stroke="#527985" stroke-width="1.15" opacity=".28"><path d="M204 71Q380-17 556 71M684 171Q729 226 687 339M75 339Q35 235 80 170"/></g>${routes}${system}${finding}${software}${sam}${assets}${coverage}${hub}${evidence}${compliance}${action}${c1ArtText(380,548,'Evidence and scores timestamped every 24 hours',{size:17,color:t.muted,anchor:'middle'})}</svg>`;
}
