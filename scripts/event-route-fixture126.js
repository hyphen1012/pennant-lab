// Test-only response instrumentation. Seed isolated scenarios, then use real render and DOM actions.
window.__route126={setup(name){
  if(!scenarioLab)throw Error('test scenario required');
  scenarioEnd();if(!scenarioStart('facilities'))throw Error('fixture start');
  game.calendarFlow=null;game.ceremonyStage=null;game.pendingCeremonyIntro=null;game.pendingEvent=null;game.pendingReview=null;game.pendingMonth=null;game.pendingRareIds=[];game.pendingMilestoneIds=[];game.pendingDraftReveal=null;game.pendingDecade=null;game.financeCrisis=null;game.reportIntroPending=false;
  Object.assign(ui,{busy:false,autoDay:null,flowInboxOpen:null,monthHistory:null,reportNewsYear:null,reportNewsPage:null,editionExit:null,draftConfirm:null,tab:'hq'});
  const t=myTeam(),p=own(t).find(p=>!playerTitleTheme(p)),date=game.year+'-04-05';
  if(!p)throw Error('fixture player');
  if(name==='finance'){game.financeCrisis={year:game.year,date,teamId:t.id,shortfall:2,status:'pending'};}
  else if(name==='injury'){game.pendingEvent={type:'injury',playerId:p.id,teamId:t.id,year:game.year,date,days:10,daysLeft:10,level:'minor',label:'検証用負傷'};}
  else if(name==='monthly'){game.monthStart=monthlySnapshot(date);finalizeMonth(date);if(!game.pendingMonth)throw Error('month fixture');game.pendingMonth.explicit=true;}
  else if(name==='draft-reveal'){const d=ensureDraft(),c=d.candidates.find(x=>!playerTitleTheme(x.player));if(!c)throw Error('draft fixture');p.draftInfo={school:c.school,round:1};game.pendingDraftReveal={year:d.year,entries:[{id:p.id,report:draftReport(d,t,c),revealed:true}]};}
  else throw Error('unknown fixture');
  window.__plAudit.take();render();
},check(name){
  if(name==='finance')return game.financeCrisis?.status==='gameover';
  if(name==='injury')return !game.pendingEvent;
  if(name==='monthly')return !game.pendingMonth;
  if(name==='draft-reveal')return !game.pendingDraftReveal;
  return false;
}};
