// Videos live beside the HTML; posters and captions stay in saved HTML copies.
let disposeScopeVideo = () => {};
function videoTimestamp(seconds) {
  return Math.floor(seconds/60)+':'+pad(seconds%60);
}
function scopeVideoPanel(id) {
  const recording=media.walkthroughs?.[id];
  if(!recording)return '';
  const scopeVideoChapters=recording.chapters,count=scopeVideoChapters.length;
  const hasIntro=recording.introSeconds>0,preview=recording.preview;
  const introButton=hasIntro?'<button type="button" data-video-start="0" aria-controls="scope-video-player"><span aria-hidden="true">▷</span><span>Introduction<small>0:00</small></span></button>':'';
  const previewButton=preview?`<button type="button" data-video-preview data-video-start="${preview.start}" aria-controls="scope-video-player"><span aria-hidden="true">≡</span><span>Walkthrough preview<small>${videoTimestamp(preview.start)}</small></span></button>`:'';
  const duration=recording.duration<60?`${recording.duration} sec`:`${Math.floor(recording.duration/60)} min ${recording.duration%60} sec`;
  const {managedNetwork,date}=recording.startingScope;
  const snapshot=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  return `<section class="scope-video" data-video-topic="${id}" aria-labelledby="scope-video-heading">
    <header class="scope-video-heading"><div><p class="eyebrow"><span></span>Watch the walkthrough</p><h2 id="scope-video-heading">${tx('t.'+id+'.title')}</h2><p>Start in ${safe(managedNetwork)} with the ${safe(snapshot)} snapshot.</p></div><span class="scope-video-duration">${duration} · Narrated</span></header>
    <video id="scope-video-player" controls playsinline preload="none" poster="${recording.poster}" aria-label="${tx('t.'+id+'.title')}: ${count}-step video walkthrough" aria-describedby="scope-video-help"><p>Your browser cannot play this video. Follow the step-by-step guide below.</p></video>
    <p id="scope-video-help" class="scope-video-help">Play with narration, turn on captions, or jump to a step. Use fullscreen for a closer look.</p>
    <nav class="scope-video-chapters" aria-label="Video chapters">${introButton}${previewButton}${scopeVideoChapters.map((time,i)=>`<button type="button" data-video-start="${time}" data-video-step="${i}" aria-controls="scope-video-player" aria-label="Jump to step ${i+1}: ${tx('t.'+id+'.s'+(i+1))}"><span>${pad(i+1)}</span><span>${tx('t.'+id+'.s'+(i+1))}<small>${videoTimestamp(time)}</small></span></button>`).join('')}</nav>
    <p class="scope-video-error" role="status" hidden>The video could not be played. Keep ${safe(recording.video)} in the same folder as this guide. You can also follow all ${count} steps in the transcript or guide below.</p>
    <details class="scope-video-transcript"><summary>Read the walkthrough transcript</summary>
      ${hasIntro?'<p class="scope-video-intro-note">Introduction (0:00). Opening music plays as the walkthrough title appears.</p>':''}
      ${preview?`<p class="scope-video-intro-note"><strong>Walkthrough preview (${videoTimestamp(preview.start)}).</strong> ${safe(preview.text)}</p>`:''}
      <ol>${scopeVideoChapters.map((_,i)=>`<li><h3>${tx('t.'+id+'.s'+(i+1))}</h3><p>${safe(recording.transcript[i])}</p></li>`).join('')}</ol></details>
  </section>`;
}
function setupScopeVideo() {
  const video=byId('scope-video-player');
  if(!video)return;
  const panel=video.closest('.scope-video'),buttons=[...panel.querySelectorAll('[data-video-start]')];
  const recording=media.walkthroughs[panel.dataset.videoTopic],scopeVideoChapters=buttons.map(button=>Number(button.dataset.videoStart));
  const urls=[];
  const asset=(data,type)=>{const url=URL.createObjectURL(new Blob([base64ToBytes(data.split(',')[1])],{type}));urls.push(url);return url;};
  video.src=recording.video;
  const track=document.createElement('track');
  track.kind='captions';track.label='English';track.srclang='en';track.src=asset(recording.captions,'text/vtt');video.append(track);
  const update=()=>{const active=scopeVideoChapters.findLastIndex(time=>video.currentTime>=time);buttons.forEach((button,i)=>{if(i===active)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});};
  let pendingTime=null;
  const seek=()=>{if(pendingTime===null)return;video.currentTime=pendingTime;pendingTime=null;update();};
  const click=event=>{const button=event.target.closest('[data-video-start]');if(!button)return;pendingTime=Number(button.dataset.videoStart);if(video.readyState>=1)seek();else video.load();};
  const error=()=>{panel.querySelector('.scope-video-error').hidden=false;};
  panel.addEventListener('click',click);video.addEventListener('timeupdate',update);video.addEventListener('loadedmetadata',seek);video.addEventListener('error',error);update();
  disposeScopeVideo=()=>{video.pause();panel.removeEventListener('click',click);video.removeEventListener('timeupdate',update);video.removeEventListener('loadedmetadata',seek);video.removeEventListener('error',error);video.removeAttribute('src');track.remove();video.load();urls.forEach(url=>URL.revokeObjectURL(url));disposeScopeVideo=()=>{};};
}
