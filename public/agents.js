(()=>{
 const $=s=>document.querySelector(s);
 const views=["assistant","code","research","memory","train"];
 function showView(name){
  for(const view of views){const panel=$("#"+view+"View");if(panel)panel.classList.toggle("hidden",view!==name)}
  document.querySelectorAll(".nav-item[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===name));
  if(name==="train")loadLessons();
 }
 document.querySelectorAll(".nav-item[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
 function message(text){const el=$("#lessonStatus");if(el)el.textContent=text}
 function showEmpty(text){const list=$("#lessonList");list.replaceChildren();const p=document.createElement("p");p.className="tool-help";p.textContent=text;list.append(p)}
 async function loadLessons(){
  const list=$("#lessonList");if(!list)return;showEmpty("Loading saved lessons…");
  try{
   const data=await api("/api/agent-lessons");list.replaceChildren();
   if(!data.items?.length){showEmpty("No lessons saved yet. Add a specific preference or correction above.");return}
   for(const item of data.items){
    const card=document.createElement("article");card.className="result-card";
    const p=document.createElement("p");p.textContent=item.lesson;
    const meta=document.createElement("small");meta.textContent="Saved "+new Date(item.created_at).toLocaleString();
    const del=document.createElement("button");del.type="button";del.className="control-button";del.textContent="DELETE";
    del.addEventListener("click",async()=>{del.disabled=true;try{await api("/api/agent-lessons",{method:"DELETE",body:JSON.stringify({id:item.id})});await loadLessons();message("Lesson deleted.")}catch(error){message(error.message);del.disabled=false}});
    card.append(p,meta,del);list.append(card);
   }
   message(data.items.length+" of "+data.limit+" lessons saved on this device.");
  }catch(error){showEmpty(error.message);message("Lessons unavailable. Check sign-in and the D1 migration.")}
 }
 $("#saveLesson")?.addEventListener("click",async()=>{
  const input=$("#lessonInput"),lesson=input.value.trim();if(lesson.length<8){message("Write a specific lesson of at least 8 characters.");return}
  const button=$("#saveLesson");button.disabled=true;message("Saving lesson…");
  try{await api("/api/agent-lessons",{method:"POST",body:JSON.stringify({lesson})});input.value="";await loadLessons();message("Lesson saved. JARVIS will use it as contextual guidance when relevant.")}
  catch(error){message(error.message)}
  finally{button.disabled=false}
 });
 $("#deleteAllLessons")?.addEventListener("click",async()=>{
  if(!confirm("Delete all saved JARVIS lessons for this device?"))return;
  const button=$("#deleteAllLessons");button.disabled=true;
  try{await api("/api/agent-lessons",{method:"DELETE",body:JSON.stringify({all:true})});await loadLessons();message("All lessons deleted.")}
  catch(error){message(error.message)}
  finally{button.disabled=false}
 });
})();
