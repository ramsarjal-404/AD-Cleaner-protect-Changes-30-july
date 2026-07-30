/* ad-workspace.js — shared AD Cleaner drill-down data + view helpers.
   Used by BOTH dashboard.html (in-context slide-over panel) and ad-cleaner.html (full page)
   so every drill-down count reconciles with the dashboard charts by construction:
     • accounts population = 412  (age Σ = lifecycle Σ = OU Σ = 412)
     • Deletion-review stage == the 180d+ bucket == 22   (stages assigned oldest→last)
     • Never logged on = 137 (89 users + 48 computers)
     • Upcoming "Delete" (30d) = 8  == hero "Scheduled deletions"
     • Policy runs (30d) = 28 Completed / 1 Failed / 1 Blocked / 3 Queued == the gauge
   Numbers here mirror the AD model in dashboard.html — keep the two in sync. */
(function(){
  'use strict';
  const BUCKETS=['20–39d','40–59d','60–89d','90–179d','180d+'];
  const BUCKET_RANGE=[[20,39],[40,59],[60,89],[90,179],[180,410]];
  const STAGES=['Password reset','Disabled','Moved to OU','Deletion review'];
  const OUS=['Former employees','London devices','Finance contractors','Service accounts','Engineering'];
  const OU_AGE={'Former employees':.12,'Service accounts':.34,'London devices':.5,'Finance contractors':.72,'Engineering':.86}; // age affinity 0=oldest → OU skews its stage mix (old = deletion/moved, recent = reset)
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const CAP=50; // rows rendered before "Showing N of M"

  const M={
    ageU:[96,72,58,44,14], ageC:[40,33,26,21,8],          // Σ 284 / 128 → 412
    stageU:[128,82,60,14], stageC:[56,36,28,8],
    ouU:[120,8,78,44,34],  ouC:[18,88,6,8,8],
    neverU:89, neverC:48,
    upA:{ d30:{u:[38,30,22,6], c:[16,12,9,2]}, d90:{u:[82,64,47,13], c:[34,26,19,4]} }, // reset/disable/move/delete
    runs:{ d30:{completed:28,failed:1,blocked:1,queued:3}, d90:{completed:86,failed:5,blocked:3,queued:3} },
    actSums:{ // per-series window totals (match dashboard trend sums) → drive activity counts
      d30:{detected:{u:836,c:376}, remediated:{u:639,c:287}, failed:{u:37,c:17}},
      d90:{detected:{u:1835,c:825}, remediated:{u:1396,c:625}, failed:{u:88,c:41}}
    }
  };

  /* deterministic RNG so the demo is stable across reloads */
  function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  function shuffle(arr,r){for(let i=arr.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
  const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const cap1=s=>s?s[0].toUpperCase()+s.slice(1):s;
  const dayOffset=n=>{const d=new Date(2026,6,27);d.setDate(d.getDate()+n);return d;};
  const fmtDate=d=>`${String(d.getDate()).padStart(2,'0')} ${MON[d.getMonth()]} ${d.getFullYear()}`;
  const dur=r=>`${3+Math.floor(r()*2)}m ${String(Math.floor(r()*60)).padStart(2,'0')}s`;

  const FIRST=['aisha','marcus','priya','ronan','sofia','dmitri','hannah','omar','lena','carlos','yuki','theo','nadia','felix','grace','ivan','maya','sean','ruth','viktor','elena','noah','farah','kojo','tara','lucas','amara','pavel','freya','sam'];
  const LAST=['kapoor','thomas','wilson','singh','ferreira','novak','patel','browne','moore','clarke','evans','hall','young','osei','reyes','walsh','khan','park','dubois','ilic','mensah','holt','vance','ramos'];
  const SVC=['archive','legacy_export','backup','sync','report_relay','scan_agent','batch_run','mail_hook','ad_probe','file_index'];
  const CPFX={'London devices':'LT-LON','Engineering':'ENG-WS','Service accounts':'SVC','Former employees':'LAP','Finance contractors':'FIN-WS'};

  function userName(ou,r,seen){
    let n;
    if(ou==='Service accounts') n='svc_'+SVC[Math.floor(r()*SVC.length)];
    else { n=FIRST[Math.floor(r()*FIRST.length)]+'.'+LAST[Math.floor(r()*LAST.length)]; if(ou==='Finance contractors')n+='.ext'; }
    let base=n,k=2; while(seen.has(n)){n=base+k;k++;} seen.add(n); return n;
  }
  function compName(ou,r,seen){
    const pfx=CPFX[ou]||'WS'; let num=101+Math.floor(r()*880),n=`${pfx}-${num}$`;
    while(seen.has(n)){num++;n=`${pfx}-${num}$`;} seen.add(n); return n;
  }

  /* ---- account population (412), exact marginals, stage correlated with age ---- */
  let _accounts=null;
  function accounts(){
    if(_accounts)return _accounts;
    const r=mulberry32(20260727), seen=new Set(), all=[];
    [['User',M.ageU,M.stageU,M.ouU,M.neverU],['Computer',M.ageC,M.stageC,M.ouC,M.neverC]].forEach(([type,age,stage,ouc,neverN])=>{
      const list=[];
      age.forEach((cnt,bi)=>{const[lo,hi]=BUCKET_RANGE[bi];for(let k=0;k<cnt;k++)list.push({type,bucket:BUCKETS[bi],days:Math.round(lo+(hi-lo)*r())});});
      // stage by days desc: oldest → Deletion review, youngest → Password reset (so Deletion review == 180d+ bucket)
      list.sort((a,b)=>b.days-a.days);
      let idx=0;[3,2,1,0].forEach(si=>{for(let k=0;k<stage[si];k++)list[idx++].stage=STAGES[si];});
      // OU: exact counts, but correlated with account age (list is days-desc) so each OU has a distinct stage mix
      const caps=OUS.map((name,oi)=>({name,cap:ouc[oi],center:OU_AGE[name]})),N=list.length;
      list.forEach((row,i)=>{
        const p=N>1?i/(N-1):0; // 0 = oldest
        let best=null,bd=Infinity;
        for(const c of caps){if(c.cap<=0)continue;const d=Math.abs(p-c.center)+(r()-0.5)*0.5;if(d<bd){bd=d;best=c;}}
        best.cap--;row.ou=best.name;
      });
      // never: bias to service accounts + newer, exact count
      const order=[...list.keys()].sort((a,b)=>(list[a].days+(list[a].ou==='Service accounts'?-60:0))-(list[b].days+(list[b].ou==='Service accounts'?-60:0)));
      for(let k=0;k<neverN;k++)list[order[k]].never=true;
      // decorate
      list.forEach(row=>{
        row.name=type==='User'?userName(row.ou,r,seen):compName(row.ou,r,seen);
        row.last=row.never?'Never logon':fmtDate(dayOffset(-row.days));
        row.next=row.stage==='Password reset'?`Disable on ${fmtDate(dayOffset(2+Math.floor(r()*22)))}`
          :row.stage==='Disabled'?`Move to OU on ${fmtDate(dayOffset(2+Math.floor(r()*26)))}`
          :row.stage==='Moved to OU'?`Deletion review in ${60+Math.floor(r()*150)} days`
          :'Delete after approval';
        row.status=row.ou==='Service accounts'?'Excluded':(row.stage==='Deletion review'&&r()<0.5)?'Protected':'In scope';
      });
      all.push(...list);
    });
    _accounts=all;return all;
  }

  /* ---- schedule (respects range); action totals match the Upcoming widget ---- */
  function schedule(range){
    const r=mulberry32(range===90?9090:9030), src=range===90?M.upA.d90:M.upA.d30;
    const acts=['Password reset','Disable','Move to OU','Delete'], rows=[];
    acts.forEach((action,ai)=>{
      const total=src.u[ai]+src.c[ai];
      for(let k=0;k<total;k++){
        const type=k<src.u[ai]?'User':'Computer', ou=OUS[Math.floor(r()*OUS.length)], day=1+Math.floor(r()*range);
        const del=action==='Delete', supp=ou==='Service accounts'&&r()<0.5;
        rows.push({date:`${fmtDate(dayOffset(day))}, 13:30`, account:type==='User'?userNameLite(ou,r):compNameLite(ou,r),
          action, ou, policy:'Inactive account lifecycle',
          notify:supp?'Suppressed':'Administrator',
          state:del?'Review required':supp?'Blocked':day<=7?'Queued':'Scheduled', type, _day:day});
      }
    });
    return rows.sort((a,b)=>a._day-b._day);
  }
  const userNameLite=(ou,r)=>ou==='Service accounts'?'svc_'+SVC[Math.floor(r()*SVC.length)]:FIRST[Math.floor(r()*FIRST.length)]+'.'+LAST[Math.floor(r()*LAST.length)]+(ou==='Finance contractors'?'.ext':'');
  const compNameLite=(ou,r)=>`${CPFX[ou]||'WS'}-${101+Math.floor(r()*880)}$`;

  /* ---- runs (respects range); outcomes match the Policy gauge ---- */
  function runs(range){
    const g=range===90?M.runs.d90:M.runs.d30, r=mulberry32(range===90?7090:7030), rows=[];
    for(let i=0;i<g.queued;i++)rows.push({date:`${fmtDate(dayOffset(i+1))}, 13:30`,policy:'Inactive account lifecycle',duration:'Not started',matched:0,succeeded:0,failed:0,status:'Queued',report:'none',_t:i+1});
    const exec=[];for(let i=0;i<g.completed;i++)exec.push('Completed');for(let i=0;i<g.failed;i++)exec.push('Failed');for(let i=0;i<g.blocked;i++)exec.push('Blocked');shuffle(exec,r);
    exec.forEach((status,i)=>{
      const matched=120+Math.floor(r()*90);
      const failed=status==='Completed'?Math.floor(r()*8):status==='Failed'?20+Math.floor(r()*22):matched;
      rows.push({date:`${fmtDate(dayOffset(-(i+1)))}, 13:30`,policy:'Inactive account lifecycle',
        duration:status==='Blocked'?'Awaiting review':status==='Failed'?`1m ${String(Math.floor(r()*60)).padStart(2,'0')}s`:dur(r),
        matched,succeeded:status==='Blocked'?0:matched-failed,failed,status,report:status==='Completed'?'report':'none',_t:-(i+1)});
    });
    return rows.sort((a,b)=>b._t-a._t);
  }

  /* ---- activity: real total count (matches trend sums) + recent sample for display ---- */
  function activityCount(params){
    const win=params.get('range')==='90'?'d90':'d30', type=params.get('type')||'all', series=params.get('series');
    const pick=s=>{const o=M.actSums[win][s];return type==='users'?o.u:type==='computers'?o.c:o.u+o.c;};
    return series?pick(series):pick('detected')+pick('remediated')+pick('failed');
  }
  function activitySample(params){
    const range=params.get('range')==='90'?90:30, r=mulberry32(range===90?8090:8030), series=params.get('series');
    const evPool=series?[cap1(series)]:['Remediated','Detected','Failed','Detected','Remediated'];
    const rows=[];
    for(let i=0;i<48;i++){
      const ev=evPool[Math.floor(r()*evPool.length)], ou=OUS[Math.floor(r()*OUS.length)];
      const type=r()<0.68?'User':'Computer', acct=type==='User'?userNameLite(ou,r):compNameLite(ou,r);
      const t=-(Math.floor(r()*range*24*60)); const d=new Date(2026,6,27);d.setMinutes(d.getMinutes()+t);
      rows.push({date:`${fmtDate(d)}, ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`,
        event:ev,account:acct,ou,policy:'Inactive account lifecycle',
        result:ev==='Detected'?'Matched':ev==='Failed'?'Blocked':'Completed',
        detail:ev==='Detected'?'Inactive account matched the policy':ev==='Failed'?'Action blocked by a protection rule':'Lifecycle action completed',
        _t:t});
    }
    return rows.sort((a,b)=>b._t-a._t);
  }

  /* ---- view configs ---- */
  const VIEWS={
    accounts:{title:'AD Cleaner accounts',description:'Review inactive accounts and the lifecycle actions planned for them.',label:'Accounts',search:'Search accounts or OUs',columns:['Account','Type','Organizational Unit','Last logon','Inactive','Lifecycle stage','Next action','Status']},
    schedule:{title:'Upcoming automated actions',description:'Verify scheduled policy actions before they reach their execution date.',label:'Scheduled actions',search:'Search scheduled actions',columns:['Scheduled for','Account','Action','Organizational Unit','Policy','Notification','State']},
    activity:{title:'Cleanup activity',description:'Trace detected accounts, completed remediation and failed action events.',label:'Activity events',search:'Search activity',columns:['Date and time','Event','Account','Organizational Unit','Policy','Result','Details']},
    runs:{title:'Policy execution history',description:'Review recent AD Cleaner runs, outcomes and generated reports.',label:'Policy runs',search:'Search policy runs',columns:['Run started','Policy','Duration','Matched','Succeeded','Failed or blocked','Status','Report']}
  };

  function statusClass(v){v=String(v);
    if(/completed|in scope|matched/i.test(v))return 'status--success';
    if(/failed|blocked|protected/i.test(v))return 'status--danger';
    if(/queued|scheduled|review/i.test(v))return 'status--warning';
    if(/excluded|suppressed/i.test(v))return 'status--neutral';
    return 'status--info';}

  const typeMatch=(rowType,p)=>{const t=p.get('type');return !t||t==='all'||rowType.toLowerCase()===t.replace(/s$/,'');};

  /* filtered rows for a tab (full set, not yet capped) */
  function filtered(tab,params){
    if(tab==='accounts'){
      let rows=accounts().filter(row=>typeMatch(row.type,params)&&
        (!params.get('stage')||row.stage===params.get('stage'))&&
        (!params.get('ou')||row.ou===params.get('ou'))&&
        (!params.get('never')||row.never)&&
        (!params.get('posture')||(params.get('posture')==='enabled'?row.stage==='Password reset':row.stage!=='Password reset'))&&
        (!params.get('bucket')||row.bucket===params.get('bucket')));
      if(params.get('group')==='ou')rows=[...rows].sort((a,b)=>a.ou.localeCompare(b.ou)||b.days-a.days);
      else if(params.get('sort')==='inactive-desc')rows=[...rows].sort((a,b)=>b.days-a.days);
      return rows;
    }
    if(tab==='schedule')return schedule(params.get('range')==='90'?90:30).filter(row=>typeMatch(row.type,params)&&(!params.get('action')||row.action===params.get('action')));
    if(tab==='runs')return runs(params.get('range')==='90'?90:30).filter(row=>!params.get('status')||row.status===params.get('status'));
    return activitySample(params).filter(row=>!params.get('series')||row.event.toLowerCase()===params.get('series'));
  }
  /* true total for the count label (activity total exceeds its display sample) */
  function total(tab,params){return tab==='activity'?activityCount(params):filtered(tab,params).length;}

  function cells(tab,row){
    if(tab==='accounts')return[`<span class="primary-cell">${esc(row.name)}</span>`,esc(row.type),esc(row.ou),esc(row.last),`${row.days} days`,`<span class="status status--info">${esc(row.stage)}</span>`,esc(row.next),`<span class="status ${statusClass(row.status)}">${esc(row.status)}</span>`];
    if(tab==='schedule')return[esc(row.date),`<span class="primary-cell">${esc(row.account)}</span>`,esc(row.action),esc(row.ou),esc(row.policy),`<span class="status ${statusClass(row.notify)}">${esc(row.notify)}</span>`,`<span class="status ${statusClass(row.state)}">${esc(row.state)}</span>`];
    if(tab==='activity')return[esc(row.date),`<span class="status ${statusClass(row.event)}">${esc(row.event)}</span>`,`<span class="primary-cell">${esc(row.account)}</span>`,esc(row.ou),esc(row.policy),`<span class="status ${statusClass(row.result)}">${esc(row.result)}</span>`,esc(row.detail)];
    return[esc(row.date),`<span class="primary-cell">${esc(row.policy)}</span>`,esc(row.duration),esc(row.matched),esc(row.succeeded),esc(row.failed),`<span class="status ${statusClass(row.status)}">${esc(row.status)}</span>`,row.report==='report'?'<a class="row-link" href="notification.html?type=report">View report</a>':'<span class="secondary-cell">Not available</span>'];
  }

  const CHIP_LABELS={type:'Account type',range:'Reporting window',stage:'Lifecycle stage',ou:'Organizational Unit',bucket:'Inactivity',series:'Event',date:'Date',action:'Action',status:'Run status',group:'View',never:'Account filter',posture:'Account state'};
  function chips(params){
    return [...params.entries()].filter(([k])=>k!=='tab'&&k!=='sort').map(([k,v])=>{
      const display=k==='never'?'Never logged on':k==='posture'?(v==='enabled'?'Still enabled':'Contained'):v==='all'?'All accounts':v==='users'?'Users':v==='computers'?'Computers':k==='range'?`${v} days`:k==='group'?'Grouped by OU':v;
      return {label:CHIP_LABELS[k]||k,value:display};
    });
  }

  /* one call renders a whole workspace surface (page or panel) into a set of element refs */
  function mount(refs,tab,params){
    const view=VIEWS[tab]||VIEWS.accounts;
    if(refs.title)refs.title.textContent=view.title;
    if(refs.desc)refs.desc.textContent=view.description;
    if(refs.dataTitle)refs.dataTitle.textContent=view.label;
    if(refs.search){refs.search.placeholder=view.search;refs.search.value='';}
    if(refs.tabs)refs.tabs.forEach(t=>{const on=t.dataset.workspaceTab===tab;t.classList.toggle('active',on);on?t.setAttribute('aria-current','page'):t.removeAttribute('aria-current');});
    // context chips
    if(refs.context){
      refs.context.innerHTML='';
      chips(params).forEach(c=>{const s=document.createElement('span');s.className='context-chip';s.innerHTML=`<strong>${esc(c.label)}:</strong> ${esc(c.value)}`;refs.context.appendChild(s);});
      if(refs.context.children.length&&refs.onClear){const a=document.createElement('button');a.type='button';a.className='context-clear';a.textContent='Clear filters';a.onclick=refs.onClear;refs.context.appendChild(a);}
    }
    if(refs.head)refs.head.innerHTML='<tr>'+view.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')+'</tr>';
    const all=filtered(tab,params), tot=total(tab,params), colspan=view.columns.length;
    const draw=()=>{
      const term=(refs.search&&refs.search.value.trim().toLowerCase())||'';
      const rows=term?all.filter(r=>Object.values(r).join(' ').toLowerCase().includes(term)):all;
      const shownTotal=term?rows.length:tot, view_rows=rows.slice(0,CAP);
      if(refs.count)refs.count.textContent=view_rows.length<shownTotal?`Showing ${view_rows.length} of ${shownTotal.toLocaleString()}`:`${shownTotal.toLocaleString()} ${shownTotal===1?'result':'results'}`;
      refs.body.innerHTML=view_rows.length?view_rows.map(r=>'<tr>'+cells(tab,r).map(c=>`<td>${c}</td>`).join('')+'</tr>').join(''):`<tr class="empty-row"><td colspan="${colspan}">No results match the current filters.</td></tr>`;
    };
    if(refs.search)refs.search.oninput=draw;
    draw();
    if(refs.risk)refs.risk.hidden=!(tab==='accounts'&&(params.get('stage')==='Deletion review'||params.get('bucket')==='180d+'||params.get('never')));
    return view;
  }

  window.ADWS={VIEWS,statusClass,chips,cells,filtered,total,mount,CAP};
})();
