// JARVIS runs in quota-free deterministic mode.
// No hosted inference provider is called, even if an AI binding or legacy
// provider secrets happen to exist in the deployment environment.
export function hasExternalModel(){
 return false;
}
export function getModelProvider(){
 return {provider:"deterministic-core",AI:null,quotaFree:true};
}
