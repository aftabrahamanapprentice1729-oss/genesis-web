import {useEffect, useRef, useState} from 'react';

export function useEngine() {
  const job = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(null);

  function cancel(reason = '', update = true) {
    const current = job.current;
    if (current) {
      job.current = null;
      clearTimeout(current.timer);
      current.controller?.abort();
      current.worker?.terminate();
      current.resolve(null);
    }
    if (update) { setBusy(false); setError(reason); }
  }

  useEffect(() => () => cancel('', false), []);

  function run(operation, args, endpoint = '', port = 8765) {
    cancel();
    setBusy(true);
    setElapsed(null);
    return new Promise(resolve => {
      const worker = endpoint ? null : new Worker(new URL('./lab.worker.js', import.meta.url), {type: 'module'});
      const controller = endpoint ? new AbortController() : null;
      const current = {worker, controller, resolve, timer: setTimeout(() => {
        cancel('The computation reached its time limit.');
      }, 10000)};
      job.current = current;
      const finish = ({value, error: message, elapsed: duration}) => {
        if (job.current !== current) return;
        if (!message) setElapsed(duration);
        job.current = null;
        clearTimeout(current.timer);
        worker?.terminate();
        setBusy(false);
        setError(message || '');
        resolve(message ? null : value);
      };
      if (worker) {
        worker.onmessage = event => finish(event.data);
        worker.onerror = () => finish({error: 'The browser worker could not complete the request.'});
        worker.postMessage({operation, args});
      } else {
        fetch(`http://127.0.0.1:${port}/api/${endpoint}`, {
          method: 'POST', signal: controller.signal,
          headers: {'Content-Type': 'application/json'}, body: JSON.stringify(args),
        }).then(response => response.json()).then(finish).catch(() => {
          finish({error: 'The local Python service is unavailable. Check the launch command and origin settings.'});
        });
      }
    });
  }

  return {run, cancel, busy, error, elapsed};
}
