// Test-response instrumentation only. Never ship with game HTML.
// Every case resets the existing isolated scenario. No saves or live account use.
window.__audit122={run(name){
  if(!scenarioLab)throw Error('test scenario required');
  scenarioEnd();if(!scenarioStart('facilities'))throw Error('fixture start');
  game.calendarFlow=null;game.ceremonyStage=null;game.pendingCeremonyIntro=null;game.pendingEvent=null;game.pendingReview=null;game.pendingMonth=null;game.pendingRareIds=[];game.pendingMilestoneIds=[];ui.busy=false;ui.autoDay=null;
  const t=myTeam(),p=own(t).find(p=>!playerTitleTheme(p)),other=game.teams.find(x=>x.id!==t.id),date=game.year+'-04-05';
  if(!p||!other)throw Error('fixture player');
  const prior=window.__plAudit.take();let html='';
  function foreign(){const m=foreignHydrate(ensureForeignMarket());const c=m.candidates.find(x=>!playerTitleTheme(x.player)&&x.status==='available');if(!c)throw Error('foreign fixture');c.scoutDiscovered=true;return {m,c};}
  function milestone(){const e={id:'test-only-event',year:game.year,date,day:1,teamId:t.id,type:'team',tone:'gold',title:'検証用球界ニュース',body:'検証用の球界ニュース。'};game.milestoneNews=[e];return e;}
  function paper(weekly=false){let d=date;if(weekly){let day=new Date(game.year+'-04-01T00:00:00Z');while(day.getUTCDay()!==1)day.setUTCDate(day.getUTCDate()+1);d=day.toISOString().slice(0,10);}else if(isWeeklyEdition(d)){d=calendarOffsetDate(d,1);}const entry={date:d,type:'rest',reason:'休養日'};const paper=buildDailyNews(entry);game.dailyBulletins=[paper];return {entry,paper};}
  switch(name){
    case 'homeScreen':html=homeScreen();break;
    case 'launchFallbackTitleScreen':html=launchFallbackTitleScreen();break;
    case 'financeCrisisScreen':game.financeCrisis={year:game.year,date,teamId:t.id,shortfall:2,status:'pending'};html=financeCrisisScreen();break;
    case 'injuryAlertScreen':game.pendingEvent={type:'injury',playerId:p.id,teamId:t.id,year:game.year,date,days:10,daysLeft:10,level:'minor',label:'検証用負傷'};html=injuryAlertScreen();break;
    case 'ceremonyAwardView':game.ceremonyStage='awards-all';html=ceremonyAwardView(false);break;
    case 'ceremonyView':game.ceremonyStage='awards-all';html=ceremonyView();break;
    case 'movementDeclarationsScreen':html=movementDeclarationsScreen();break;
    case 'movementMarketScreen':html=movementMarketScreen();break;
    case 'monthlyReviewScreen':game.monthStart=monthlySnapshot(date);finalizeMonth(date);if(!game.pendingMonth)throw Error('month fixture');html=monthlyReviewScreen();break;
    case 'dailyNewsScreen':{const {entry,paper:issue}=paper(false);if(issue.weekly)throw Error('daily fixture');html=dailyNewsScreen(entry);break;}
    case 'newspaperView':{const {paper:issue}=paper(false);html=newspaperView(issue,false);break;}
    case 'weeklyMailView':{const {paper:issue}=paper(true);if(!issue.weekly)throw Error('weekly fixture');html=weeklyMailView(issue,false);break;}
    case 'milestoneNewsScreen':{const e=milestone();game.pendingMilestoneIds=[e.id];html=milestoneNewsScreen();break;}
    case 'optionalNewsScreen':milestone();ui.reportNewsYear=game.year;html=optionalNewsScreen();break;
    case 'decadeView':archiveSeason();{const period=decadePeriods(game.seasonArchive)[0];if(!period)throw Error('archive fixture');html=decadeView(period.end,false);}break;
    case 'draftCutScreen':ensureDraft();html=draftCutScreen();break;
    case 'draftAnnouncementView':{const d=ensureDraft(),c=d.candidates.find(x=>!playerTitleTheme(x.player));if(!c)throw Error('draft fixture');d.announcement={rows:[{teamId:t.id,candidateId:c.id,round:1,contested:false}],cursor:0,pickStart:0,passStart:0};html=draftAnnouncementView(d);break;}
    case 'draftRevealView':{const d=ensureDraft(),c=d.candidates.find(x=>!playerTitleTheme(x.player));if(!c)throw Error('reveal fixture');p.draftInfo={school:c.school,round:1};game.pendingDraftReveal={year:d.year,entries:[{id:p.id,report:draftReport(d,t,c),revealed:true}]};html=draftRevealView();break;}
    case 'gameSetScreen':html=gameSetScreen({home:t.id,away:other.id,homeScore:3,awayScore:2,day:1});break;
    case 'foreignDiscoveryScreen':{const {c}=foreign();const q={...c.player,specialCategory:'STAR'};html=foreignDiscoveryScreen({category:'STAR',country:c.country,scoutTeamId:t.id,scoutLevel:2},q,1,'',1,true);break;}
    case 'foreignReportView':{const {m,c}=foreign();if(!foreignResearch(m,t,c,'field'))throw Error('research fixture');ui.foreignReportTask='field';html=foreignReportView(m,t,c);break;}
    case 'foreignNegotiationView':case 'foreignWaitingView':case 'foreignCounterView':{const {m,c}=foreign();if(!foreignBegin(m,t,c))throw Error('negotiation fixture');const conv=m.negotiations[t.id];if(name==='foreignNegotiationView')html=foreignNegotiationView(m,t,c,conv);else if(name==='foreignWaitingView'){Object.assign(conv,{status:'waiting',waitDays:1,updates:[{date,text:'検証用代理人連絡'}],dueDate:calendarOffsetDate(date,1)});html=foreignWaitingView(m,t,c,conv);}else{const o=foreignOffer(m,c,1);Object.assign(conv,{status:'counter',counter:{rivalId:other.id,originalSalary:o.salary,amount:.1,revised:{...o,salary:o.salary+.1}}});html=foreignCounterView(m,t,c,conv);}break;}
    default:throw Error('unknown test screen');
  }
  if(typeof html!=='string'||html.length<80)throw Error('blank markup');
  // Render under the actual product shell/styles, no hidden test metrics in shipping UI.
  const root=document.querySelector('#app');root.innerHTML='<div class="app-shell" style="'+clubThemeStyle(t)+'"><main class="main">'+html+'</main></div>';
  const rendered=window.__plAudit.take();return {observed:rendered.includes(name),length:html.length};
}};
