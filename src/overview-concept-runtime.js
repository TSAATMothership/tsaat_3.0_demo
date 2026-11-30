// Concept 1 has its own lifecycle so the retained Overview remains unchanged.
let c1Runtime = null;
let c1MotionPaused = false;

function disposeOverviewConcept() {
  const runtime=c1Runtime;if(!runtime)return;
  runtime.abort.abort();runtime.observer?.disconnect();runtime.dialogObserver?.disconnect();runtime.heroObserver?.disconnect();
  runtime.root.classList.add('c1-hero-paused');if(runtime.heroVisual)runtime.heroVisual.dataset.c1HeroMotion='paused';
  runtime.stories.forEach(story=>story.dispose());cancelAnimationFrame(runtime.scrollFrame);
  runtime.video?.pause();runtime.video?.removeAttribute('src');runtime.video?.load();
  if(runtime.dialog?.open)runtime.dialog.close();if(runtime.diagram?.open)runtime.diagram.close();
  runtime.canvas?.replaceChildren();runtime.urls.forEach(url=>URL.revokeObjectURL(url));
  c1Runtime=null;
}

function setupOverviewConcept() {
  disposeOverviewConcept();const root=document.querySelector('.overview-page.concept-page');if(!root)return;
  const abort=new AbortController(),signal=abort.signal,motion=matchMedia('(prefers-reduced-motion: reduce)');
  const r={root,abort,stories:[],observer:null,dialogObserver:null,heroObserver:null,heroVisible:false,heroVisual:root.querySelector('#ov-what .ov-hero-visual'),scrollFrame:0,hoverHost:null,urls:[],
    dialog:root.querySelector('#overview-video-dialog'),video:root.querySelector('#overview-film'),videoOpener:null,
    diagram:root.querySelector('#overview-diagram-dialog'),canvas:root.querySelector('#ov-diagram-canvas'),diagramOpener:null,
    diagramZoom:1,diagramWidth:1000,diagramHeight:500,diagramFitted:true};
  c1Runtime=r;
  const sections=[...root.querySelectorAll('[data-ov-section]')],frames=[...root.querySelectorAll('[data-ov-frame]')];
  const rail=root.querySelector('.ov-rail'),mainTrack=rail.querySelector('.ov-rail-track'),processNav=rail.querySelector('.c1-process-subnav');
  const majorNav=[...mainTrack.querySelectorAll('[data-ov-jump]')],processButtons=[...(processNav?.querySelectorAll('[data-ov-jump]')||[])];
  const processButton=majorNav.find(button=>button.dataset.ovJump==='process');
  const setProcessNav=major=>{
    if(!processNav)return;
    const open=major==='process';
    if(!open&&processNav.contains(document.activeElement)){
      (majorNav.find(button=>button.dataset.ovJump===major)||processButton)?.focus({preventScroll:true});
    }
    rail.classList.toggle('c1-process-nav-open',open);
    processNav.inert=!open;processNav.setAttribute('aria-hidden',String(!open));
    processButton?.setAttribute('aria-expanded',String(open));
  };
  const reduced=()=>motion.matches||c1MotionPaused;
  const blocked=()=>document.hidden||Boolean(document.querySelector('dialog[open]'));
  const resetHover=()=>{r.hoverHost?.querySelectorAll('.ov-entity-highlight').forEach(node=>node.classList.remove('ov-entity-highlight'));r.hoverHost=null;};
  const syncHero=()=>{
    const paused=!r.heroVisible||reduced()||blocked()||Boolean(root.querySelector('#ov-what')?.hidden);
    root.classList.toggle('c1-hero-paused',paused);
    if(r.heroVisual)r.heroVisual.dataset.c1HeroMotion=paused?'paused':'running';
  };
  const syncStories=()=>{
    root.classList.toggle('c1-dialog-open',Boolean(document.querySelector('dialog[open]')));
    r.stories.forEach(story=>story.sync());syncHero();
  };

  const showIntroTab=(id,{resetScroll=false}={})=>{
    if(!['what','origins'].includes(id))return;
    root.querySelectorAll('[data-ov-intro-tab]').forEach(button=>{
      const selected=button.dataset.ovIntroTab===id;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
      const panel=root.querySelector('#'+button.getAttribute('aria-controls'));panel.hidden=!selected;
      if(selected&&resetScroll)panel.scrollTop=0;
    });
    syncHero();
  };
  r.showIntroTab=showIntroTab;
  const navigationOffset=()=>parseFloat(getComputedStyle(rail).top)+rail.getBoundingClientRect().height;
  const fitNavigationEnd=()=>{
    const last=frames.at(-1);if(!last)return;
    const previous=parseFloat(root.style.getPropertyValue('--ov-tail-space'))||0;
    const afterLast=document.documentElement.scrollHeight-(window.scrollY+last.getBoundingClientRect().bottom)-previous;
    // Reserve enough tail for the collapsed rail too, so a closing tween cannot
    // clamp the final chapter's scroll position on a tall display.
    const collapsedOffset=navigationOffset()-(processNav?.getBoundingClientRect().height||0);
    const needed=Math.max(0,innerHeight-collapsedOffset-last.getBoundingClientRect().height-afterLast);
    root.style.setProperty('--ov-tail-space',Math.ceil(needed)+'px');
  };
  const updateScroll=()=>{
    cancelAnimationFrame(r.scrollFrame);r.scrollFrame=0;if(!root.isConnected)return;
    const top=root.getBoundingClientRect().top,total=Math.max(1,root.scrollHeight-innerHeight);
    root.style.setProperty('--ov-progress',Math.max(0,Math.min(1,-top/total)).toFixed(4));
    const readingTop=rail.getBoundingClientRect().bottom;let active=null,largest=0,fallback=sections.find(section=>!section.hidden)?.dataset.ovSection;
    for(const frame of frames){
      const chapter=frame.classList.contains('ov-introduction')?frame.querySelector('[data-ov-section]:not([hidden])'):frame.closest('[data-ov-section]');
      if(!chapter)continue;const box=frame.getBoundingClientRect();
      if(box.top<=readingTop)fallback=chapter.dataset.ovSection;
      const visible=Math.max(0,Math.min(box.bottom,innerHeight)-Math.max(box.top,readingTop));
      if(visible>largest){largest=visible;active=chapter.dataset.ovSection;}
    }
    active=active||fallback;
    const meta=c1Section(active),major=meta.parent||active;
    setProcessNav(major);
    majorNav.forEach(button=>{if(button.dataset.ovJump===major)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
    processButtons.forEach(button=>{if(button.dataset.ovJump===active)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
    const index=sections.findIndex(section=>section.dataset.ovSection===active);root.querySelector('[data-ov-chapter-select]').value=active;
    root.querySelector('[data-ov-chapter-count]').textContent=meta.number+' / '+String(c1Chapters.length).padStart(2,'0');
    for(const [direction,offset] of [['prev',-1],['next',1]]){
      const button=root.querySelector('[data-ov-'+direction+']'),next=sections[index+offset];button.disabled=!next;
      button.setAttribute('aria-label',(direction==='prev'?'Previous':'Next')+' chapter'+(next?': '+c1Section(next.dataset.ovSection).title:''));
    }
    if(root.dataset.activeChapter!==active){
      for(const [track,buttons,id] of [[mainTrack,majorNav,major],[processNav,processButtons,active]]){
        const button=buttons.find(item=>item.dataset.ovJump===id);
        if(button&&track.clientWidth&&track.scrollWidth>track.clientWidth){
          const offset=button.getBoundingClientRect().left-track.getBoundingClientRect().left;
          track.scrollTo({left:track.scrollLeft+offset-(track.clientWidth-button.offsetWidth)/2,behavior:'instant'});
        }
      }
    }
    root.dataset.activeChapter=active;
  };
  const queueScroll=()=>{if(!r.scrollFrame)r.scrollFrame=requestAnimationFrame(updateScroll);};
  const jumpToChapter=id=>{
    const target=root.querySelector('#ov-'+CSS.escape(id));if(!target)return;
    setProcessNav(c1Section(id).parent||id);
    showIntroTab(id,{resetScroll:true});target.scrollTop=0;
    const destination=target.closest('.ov-introduction')||(target.matches('[data-ov-frame]')?target:target.querySelector('[data-ov-frame]'))||target;
    destination.scrollTop=0;fitNavigationEnd();
    window.scrollTo({top:Math.max(0,window.scrollY+destination.getBoundingClientRect().top-navigationOffset()),behavior:'instant'});
    target.querySelector('h1,h2,h3')?.focus({preventScroll:true});updateScroll();
  };
  r.jumpToChapter=jumpToChapter;

  function setupStory(host) {
    const id=host.dataset.c1Story,content=c1ChapterContent.find(chapter=>chapter.id===id);if(!content)return null;
    const stepDuration=3000,duration=content.frames.length*stepDuration;
    const graphic=host.querySelector('#c1-'+id+'-graphic'),caption=host.querySelector('#c1-'+id+'-caption');
    const state={elapsed:motion.matches?duration:0,intent:!motion.matches,visible:false,frame:0,lastTime:0,option:0,painted:'',observer:null};
    const selectedFrames=()=>content.options?.[state.option]?.frames||content.frames;
    const frameIndex=()=>Math.min(content.frames.length-1,Math.floor(state.elapsed/stepDuration));
    const canPlay=()=>state.intent&&!reduced()&&!blocked()&&state.visible&&state.elapsed<duration;
    const paint=()=>{
      const index=frameIndex(),key=index+'-'+state.option;
      host.dataset.step=String(index);host.dataset.elapsed=String(Math.round(state.elapsed));
      if(state.painted!==key){
        const frames=selectedFrames();
        graphic.innerHTML=c1ChapterArt(id,index,state.option);
        caption.innerHTML=ovDetail(frames[index]);
        host.querySelectorAll('[data-c1-step]').forEach((button,step)=>{
          button.querySelector('b').textContent=frames[step].title;
          button.setAttribute('aria-label',`Moment ${step+1}: ${frames[step].title}`);
        });
        state.painted=key;
      }
      host.querySelectorAll('[data-c1-step]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.c1Step)===index)));
      const progress=host.querySelector('[data-c1-progress]'),percent=Math.round(state.elapsed/duration*100);
      progress.setAttribute('aria-valuenow',String(percent));progress.querySelector('i').style.width=percent+'%';
    };
    const tick=now=>{
      state.frame=0;if(!canPlay()){sync();return;}
      if(state.lastTime)state.elapsed=Math.min(duration,state.elapsed+Math.min(100,now-state.lastTime));
      state.lastTime=now;paint();if(state.elapsed>=duration)state.intent=false;sync();
    };
    const sync=()=>{
      const playing=canPlay(),done=state.elapsed>=duration;
      if(playing&&!state.frame)state.frame=requestAnimationFrame(tick);
      if(!playing){cancelAnimationFrame(state.frame);state.frame=0;state.lastTime=0;}
      const playback=reduced()?'motion-paused':done?'complete':playing?'playing':state.intent?'waiting':'paused';
      host.dataset.playback=playback;caption.setAttribute('aria-live',playing?'off':'polite');
      const status=host.querySelector('[data-c1-status]'),label=motion.matches?'Reduced motion':c1MotionPaused?'Motion paused':done?'Sequence complete':playing?'Playing':state.intent?'Plays when in view':'Paused';
      if(status.textContent!==label)status.textContent=label;
      const button=host.querySelector('[data-c1-play]'),action=state.intent&&!done?'Pause':'Play';
      button.textContent=action;button.setAttribute('aria-label',action+' '+content.title+' animation');button.disabled=reduced();
      host.querySelector('[data-c1-replay]').disabled=reduced();
    };
    const restart=()=>{state.elapsed=motion.matches?duration:0;state.intent=!motion.matches;state.lastTime=0;paint();sync();};
    host.addEventListener('click',event=>{
      const button=event.target.closest('button');if(!button||!host.contains(button))return;
      if(button.hasAttribute('data-c1-option')){
        const index=Number(button.dataset.c1Option),option=content.options?.[index];if(!option)return;state.option=index;state.painted='';
        host.querySelectorAll('[data-c1-option]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
        host.querySelector('#c1-'+id+'-detail').innerHTML=ovDetail(option);restart();
      }else if(button.hasAttribute('data-c1-step')){
        const index=Number(button.dataset.c1Step);if(!content.frames[index])return;
        state.elapsed=index===content.frames.length-1?duration:index*stepDuration;state.intent=false;state.lastTime=0;paint();sync();
      }else if(button.hasAttribute('data-c1-replay'))restart();
      else if(button.hasAttribute('data-c1-play')){
        if(state.elapsed>=duration)restart();else{state.intent=!state.intent;state.lastTime=0;sync();}
      }
    },{signal});
    if('IntersectionObserver' in window){
      state.observer=new IntersectionObserver(entries=>{state.visible=entries[0].isIntersecting&&entries[0].intersectionRatio>=.15;sync();},{threshold:[0,.15]});
      state.observer.observe(host.querySelector('.ov-visual'));
    }else state.visible=true;
    paint();sync();
    return {sync,motionChanged:()=>{if(motion.matches){state.elapsed=duration;state.intent=false;paint();}sync();},dispose:()=>{state.observer?.disconnect();cancelAnimationFrame(state.frame);state.frame=0;state.lastTime=0;}};
  }
  root.querySelectorAll('[data-c1-story]').forEach(host=>{const story=setupStory(host);if(story)r.stories.push(story);});

  const updateMotion=()=>{
    const paused=reduced();root.dataset.motion=paused?'paused':'active';root.classList.toggle('ov-motion-paused',paused);
    const button=root.querySelector('[data-ov-motion]');button.setAttribute('aria-pressed',String(paused));button.setAttribute('aria-label',paused?'Resume overview animations':'Pause overview animations');
    button.querySelector('.ov-motion-label').textContent=motion.matches?'Reduced motion':paused?'Resume motion':'Pause motion';button.disabled=motion.matches;
    button.title=motion.matches?'Reduced motion follows your device preference.':'';
    if(paused)resetHover();r.stories.forEach(story=>story.motionChanged());syncHero();
  };
  const select=(kind,index,items)=>{
    if(!items[index])return;
    root.querySelectorAll('[data-ov-'+kind+']').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.getAttribute('data-ov-'+kind))===index)));
    const detail=root.querySelector('#ov-'+kind+'-detail');
    if(kind==='layer')detail.querySelectorAll('[data-layer-description]').forEach(panel=>{const active=Number(panel.dataset.layerDescription)===index;panel.classList.toggle('is-active',active);panel.setAttribute('aria-hidden',String(!active));});
    else if(detail)detail.innerHTML=ovDetail(items[index]);
    const visual=root.querySelector('[data-'+kind+']');if(visual)visual.dataset[kind]=String(index);
  };

  const closeVideo=()=>{
    r.video.pause();r.video.removeAttribute('src');r.video.removeAttribute('poster');r.video.replaceChildren();r.video.load();
    if(r.dialog.open)r.dialog.close();r.urls.forEach(url=>URL.revokeObjectURL(url));r.urls=[];
    const button=r.videoOpener;r.videoOpener=null;if(button?.isConnected)button.focus({preventScroll:true});syncStories();
  };
  const diagramFit=()=>{
    const style=getComputedStyle(r.canvas),width=r.canvas.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),height=r.canvas.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
    return Math.max(.01,Math.min(2,width/r.diagramWidth,height/r.diagramHeight));
  };
  const setDiagramZoom=(value,fitted=false)=>{
    const minimum=Math.min(.1,diagramFit());r.diagramZoom=Math.max(minimum,Math.min(2,value));r.diagramFitted=fitted;
    const svg=r.canvas.querySelector('.ov-diagram');if(svg)svg.style.width=Math.floor(r.diagramWidth*r.diagramZoom)+'px';
    root.querySelector('#ov-diagram-scale').textContent=Math.round(r.diagramZoom*100)+'%';
    root.querySelector('[data-ov-zoom="out"]').disabled=r.diagramZoom<=minimum+.001;root.querySelector('[data-ov-zoom="in"]').disabled=r.diagramZoom>=2;
    root.querySelector('[data-ov-zoom="fit"]').setAttribute('aria-pressed',String(fitted));
  };
  const fitDiagram=()=>{setDiagramZoom(diagramFit(),true);r.canvas.scrollTo(0,0);};
  // Keep magnified detail reachable with a pointer or keyboard inside the fitted window.
  let diagramDrag=null;
  r.canvas.setAttribute('aria-label','Expanded diagram. When zoomed in, drag or use arrow keys to pan.');
  r.diagram.querySelector('.ov-diagram-zoom span').textContent='Drag or use arrow keys to pan when zoomed in.';
  r.canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||r.diagramFitted)return;
    diagramDrag={x:event.clientX,y:event.clientY,left:r.canvas.scrollLeft,top:r.canvas.scrollTop};
    r.canvas.setPointerCapture(event.pointerId);
  },{signal});
  r.canvas.addEventListener('pointermove',event=>{
    if(diagramDrag)r.canvas.scrollTo(diagramDrag.left+diagramDrag.x-event.clientX,diagramDrag.top+diagramDrag.y-event.clientY);
  },{signal});
  r.canvas.addEventListener('lostpointercapture',()=>{diagramDrag=null;},{signal});
  r.canvas.addEventListener('keydown',event=>{
    const delta={ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]}[event.key];
    if(delta){event.preventDefault();r.canvas.scrollBy(...delta);}
  },{signal});
  const closeDiagram=()=>{if(r.diagram.open)r.diagram.close();};
  const openDiagram=(id,button)=>{
    const original=root.querySelector('#ov-'+CSS.escape(id)+' .ov-visual .ov-diagram');if(!original)return;
    const host=original.closest('.ov-visual'),wrapper=document.createElement('div'),svg=original.cloneNode(true);wrapper.className=host.className+' ov-diagram-expanded';
    for(const attribute of host.attributes)if(attribute.name.startsWith('data-'))wrapper.setAttribute(attribute.name,attribute.value);
    const ids=new Map();for(const node of svg.querySelectorAll('[id]')){const old=node.id,next='c1-zoom-'+old;ids.set(old,next);node.id=next;}
    for(const node of [svg,...svg.querySelectorAll('*')])for(const attribute of [...node.attributes]){
      let value=attribute.value;for(const [old,next] of ids){value=value.split('url(#'+old+')').join('url(#'+next+')');if(value==='#'+old)value='#'+next;if(['aria-labelledby','aria-describedby'].includes(attribute.name))value=value.split(' ').map(token=>token===old?next:token).join(' ');}
      if(value!==attribute.value)node.setAttribute(attribute.name,value);
    }
    // Pulse visible connections in sequence while leaving labels and node positions stable.
    svg.querySelectorAll('path[stroke],line[stroke],circle[stroke],.ov-flow-line').forEach((line,index)=>{
      line.classList.add('c1-popup-signal');
      line.style.setProperty('--signal-delay',-(index%9)*.27+'s');
    });
    wrapper.append(svg);r.canvas.replaceChildren(wrapper);r.diagramWidth=svg.viewBox.baseVal.width||1000;r.diagramHeight=svg.viewBox.baseVal.height||500;r.diagramOpener=button;
    root.querySelector('#ov-diagram-title').textContent=c1Section(id).title;r.diagram.showModal();syncStories();fitDiagram();root.querySelector('[data-ov-close-diagram]').focus({preventScroll:true});
  };
  const openVideo=(id,button)=>{
    if(!c1Navigation.some(chapter=>chapter.id===id)||id==='what')return;
    const section=c1Section(id),film=section.video||c1Film(section);if(!film.file)return;r.videoOpener=button;
    root.querySelector('#overview-film-title').textContent=section.title;root.querySelector('.ov-film-status').textContent='A caption-led motion story. Use the video controls to pause, seek or view full screen.';
    r.video.pause();r.video.replaceChildren();r.video.src=film.file;if(film.poster)r.video.poster=film.poster;else r.video.removeAttribute('poster');
    if(film.captions){
      const track=document.createElement('track');track.kind='captions';track.srclang='en';track.label='English';track.default=false;let data=film.captions;
      if(data.startsWith('data:')){const comma=data.indexOf(',');data=data.slice(0,comma).includes(';base64')?new TextDecoder().decode(base64ToBytes(data.slice(comma+1))):decodeURIComponent(data.slice(comma+1));}
      if(data.trim().startsWith('WEBVTT')){const url=URL.createObjectURL(new Blob([data],{type:'text/vtt'}));r.urls.push(url);track.src=url;}else track.src=data;r.video.append(track);
    }
    const scenes=film.scenes||section.film||[];
    root.querySelector('.ov-film-transcript div').innerHTML=scenes.length?scenes.map(scene=>`<p><strong>${safe(scene.headline)}</strong>${scene.subtitle?'<br>'+safe(scene.subtitle):''}<br>${safe(scene.body)}</p>`).join(''):ovParagraphs([section.lead,...section.body,section.takeaway]);
    root.querySelector('.ov-film-transcript').open=false;r.dialog.showModal();syncStories();root.querySelector('[data-ov-close-video]').focus({preventScroll:true});
    r.video.play().catch(()=>{if(r.dialog.open&&!r.video.error)root.querySelector('.ov-film-status').textContent='Select Play in the video controls to begin the video.';});
  };

  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||!root.contains(button))return;
    if(button.hasAttribute('data-ov-intro-tab')){showIntroTab(button.dataset.ovIntroTab);updateScroll();return;}
    if(button.hasAttribute('data-ov-jump')){jumpToChapter(button.dataset.ovJump);return;}
    if(button.hasAttribute('data-ov-prev')||button.hasAttribute('data-ov-next')){updateScroll();const index=sections.findIndex(section=>section.dataset.ovSection===root.dataset.activeChapter),next=sections[index+(button.hasAttribute('data-ov-prev')?-1:1)];if(next)jumpToChapter(next.dataset.ovSection);return;}
    if(button.hasAttribute('data-ov-motion')){c1MotionPaused=!c1MotionPaused;updateMotion();return;}
    if(button.classList.contains('c1-question-button')){root.querySelector('#c1-questions').showModal();return;}
    if(button.hasAttribute('data-ov-expand')){openDiagram(button.dataset.ovExpand,button);return;}
    if(button.hasAttribute('data-ov-close-diagram')){closeDiagram();return;}
    if(button.hasAttribute('data-ov-zoom')){const action=button.dataset.ovZoom;if(action==='fit')fitDiagram();else setDiagramZoom(r.diagramZoom+(action==='in'?.25:-.25));return;}
    if(button.hasAttribute('data-overview-video')){openVideo(button.dataset.overviewVideo,button);return;}
    if(button.hasAttribute('data-ov-close-video')){closeVideo();return;}
    if(button.hasAttribute('data-ov-timeline')){const index=Number(button.dataset.ovTimeline);select('timeline',index,overviewContent.timeline);root.querySelector('.ov-timeline-year').textContent=overviewContent.timeline[index].date;root.querySelector('.ov-timeline-counter b').textContent=String(index+1).padStart(2,'0');return;}
    if(button.hasAttribute('data-ov-layer')){select('layer',Number(button.dataset.ovLayer),ovOptions(overviewContent.layers));return;}
    if(button.hasAttribute('data-ov-benefit')){select('benefit',Number(button.dataset.ovBenefit),c1Benefits);return;}
  },{signal});
  root.addEventListener('keydown',event=>{
    const tab=event.target.closest('[data-ov-intro-tab]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const tabs=[...root.querySelectorAll('[data-ov-intro-tab]')],index=tabs.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    showIntroTab(tabs[next].dataset.ovIntroTab);tabs[next].focus({preventScroll:true});updateScroll();
  },{signal});
  root.addEventListener('change',event=>{if(event.target.matches('[data-ov-chapter-select]'))jumpToChapter(event.target.value);},{signal});
  r.diagram.addEventListener('cancel',event=>{event.preventDefault();closeDiagram();},{signal});
  r.diagram.addEventListener('close',()=>{r.canvas.replaceChildren();const button=r.diagramOpener;r.diagramOpener=null;if(button?.isConnected)button.focus({preventScroll:true});syncStories();},{signal});
  for(const [dialog,close] of [[r.diagram,closeDiagram],[r.dialog,closeVideo]])dialog.addEventListener('click',event=>{if(event.target!==dialog)return;event.stopPropagation();const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();},{signal});
  r.dialog.addEventListener('cancel',event=>{event.preventDefault();closeVideo();},{signal});
  r.dialog.addEventListener('close',()=>{if(r.video.hasAttribute('src'))closeVideo();syncStories();},{signal});
  r.video.addEventListener('error',()=>{if(r.dialog.open){const file=r.video.getAttribute('src')||'the overview MP4 file';root.querySelector('.ov-film-status').textContent='This video could not be opened. Keep '+file+' in the same folder as the guide, or read the transcript below.';}},{signal});
  let hoveredPart=null;
  const highlightPart=part=>{
    if(part===hoveredPart)return;
    hoveredPart?.classList.remove('c1-part-lit');
    hoveredPart=part;
    if(part){
      part.classList.add('c1-hover-part');
      // Establish the unlit filter before the first transition on a new part.
      getComputedStyle(part).filter;
      part.classList.add('c1-part-lit');
    }
  };
  root.addEventListener('pointerover',event=>{
    const target=event.target,svg=target.closest('.ov-visual svg.ov-diagram');
    if(!svg||target===svg||target.closest('text')||event.pointerType==='touch'){highlightPart(null);return;}
    const entity=target.closest('[data-c1-hero-node],[data-c1-process-stage],.ov-terrain-device,[data-c1-model-environment],[data-c1-score-environment],[data-c1-hero-route]');
    let part=entity||target.closest('g')||target;
    if(part.tagName==='rect'&&!part.hasAttribute('stroke')&&part.parentNode===svg)part=null;
    highlightPart(part);
  },{signal,passive:true});
  root.addEventListener('pointerout',event=>{
    const svg=event.target.closest('svg.ov-diagram');
    if(svg&&!svg.contains(event.relatedTarget))highlightPart(null);
  },{signal,passive:true});
  window.addEventListener('blur',()=>highlightPart(null),{signal});
  root.addEventListener('pointerover',event=>{const device=event.target.closest('.ov-terrain-device'),host=device?.closest('.ov-visual');if(!host||event.pointerType==='touch')return;resetHover();r.hoverHost=host;host.querySelectorAll('.ov-terrain-device').forEach(node=>node.classList.toggle('ov-entity-highlight',node.dataset.device===device.dataset.device));},{signal,passive:true});
  root.addEventListener('pointerout',event=>{const device=event.target.closest('.ov-terrain-device');if(device&&!device.contains(event.relatedTarget))resetHover();},{signal,passive:true});
  window.addEventListener('blur',resetHover,{signal});
  window.addEventListener('scroll',queueScroll,{signal,passive:true});
  window.addEventListener('resize',()=>{fitNavigationEnd();queueScroll();if(r.diagram.open&&r.diagramFitted)fitDiagram();},{signal,passive:true});
  document.addEventListener('visibilitychange',()=>{root.classList.toggle('ov-document-hidden',document.hidden);if(document.hidden)resetHover();syncStories();},{signal});
  motion.addEventListener('change',updateMotion,{signal});
  r.dialogObserver=new MutationObserver(syncStories);r.dialogObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  if(r.heroVisual){
    if('IntersectionObserver' in window){
      r.heroObserver=new IntersectionObserver(entries=>{r.heroVisible=entries[0].isIntersecting&&entries[0].intersectionRatio>=.15;syncHero();},{threshold:[0,.15]});
      r.heroObserver.observe(r.heroVisual.querySelector('.c1-hero-diagram')||r.heroVisual);
    }else r.heroVisible=true;
  }
  if('IntersectionObserver' in window){r.observer=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle('is-visible',entry.isIntersecting)),{rootMargin:'10% 0px 10% 0px'});sections.forEach(section=>r.observer.observe(section));}else sections.forEach(section=>section.classList.add('is-visible'));
  root.classList.toggle('ov-document-hidden',document.hidden);updateMotion();fitNavigationEnd();updateScroll();syncStories();
}
