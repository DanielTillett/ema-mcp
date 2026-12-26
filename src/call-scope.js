const { AsyncLocalStorage } = require('node:async_hooks');

const calls = new AsyncLocalStorage();

function callSignal(deadline) {
  const caller = calls.getStore();
  caller?.throwIfAborted();
  return caller && deadline ? AbortSignal.any([caller, deadline]) : caller ?? deadline;
}

module.exports = { calls, callSignal };
