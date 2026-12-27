// Listens to NASA's public feed of readings from the station (the one behind "ISS Live").
// It speaks just enough of the feed's language, Lightstreamer TLCP 2.1, to receive a few values.
const SERVER = 'wss://push.lightstreamer.com/lightstreamer';
const FIELDS = ['TimeStamp', 'Value'];

// Readings are stamped in hours since the start of December 31 of the year before.
export function stampToTime(hours, now = Date.now()) {
  const year = new Date(now).getUTCFullYear();
  const times = [year - 1, year, year + 1].map((y) => Date.UTC(y - 1, 11, 31) + hours * 3600000);
  return times.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
}

// An update lists only what changed: nothing means "same as before", ^3 means the next three are the same.
export function applyUpdate(old, text) {
  const values = [];
  for (const part of text.split('|')) {
    if (part === '') values.push(old[values.length] ?? null);
    else if (part === '#') values.push(null);
    else if (part === '$') values.push('');
    else if (/^\^\d+$/.test(part)) for (let n = Number(part.slice(1)); n > 0; n--) values.push(old[values.length] ?? null);
    else values.push(decodeURIComponent(part));
  }
  return values;
}

// Calls onReading(item, value, time) for each reading. Reconnects by itself, waiting longer each time
// it gets nowhere, and rests while the page is in the background.
export function listen(items, onReading, { server = SERVER, set = 'ISSLIVE', adapter, fields = FIELDS } = {}) {
  let socket = null, retry = 0, wait = 5000, silence = 0;

  function connect() {
    clearTimeout(retry);
    if (socket || document.hidden) return;
    let mine;
    try { mine = new WebSocket(server, 'TLCP-2.1.0.lightstreamer.com'); } catch { return; } // blocked by the browser
    socket = mine;
    const latest = items.map(() => []);
    const request = (name, values) => mine.send(`${name}\r\n${new URLSearchParams(values)}`);
    const heard = () => { clearTimeout(silence); silence = setTimeout(lost, 60000); };
    function lost() {
      if (socket !== mine) return;
      disconnect();
      retry = setTimeout(connect, wait);
      wait = Math.min(wait * 2, 300000);
    }
    heard();
    mine.onclose = lost;
    mine.onerror = lost;
    mine.onopen = () => request('create_session', {
      LS_adapter_set: set, LS_cid: 'mgQkwtwdysogQz2BJ4Ji kOj2Bg', LS_send_sync: 'false', LS_keepalive_millis: '20000',
    });
    mine.onmessage = ({ data }) => {
      heard();
      for (const line of String(data).split('\r\n')) {
        const [kind] = line.split(',', 1);
        if (kind === 'CONOK') {
          request('control', {
            LS_reqId: '1', LS_op: 'add', LS_subId: '1', LS_mode: 'MERGE', LS_snapshot: 'true',
            LS_group: items.join(' '), LS_schema: fields.join(' '), ...(adapter && { LS_data_adapter: adapter }),
          });
        } else if (kind === 'U') {
          const [, , index, ...rest] = line.split(',');
          const i = Number(index) - 1;
          if (!items[i]) continue;
          latest[i] = applyUpdate(latest[i], rest.join(','));
          const [stamp, value] = latest[i];
          if (!stamp || !value || !Number.isFinite(Number(stamp)) || !Number.isFinite(Number(value))) continue;
          wait = 5000;
          onReading(items[i], Number(value), stampToTime(Number(stamp)));
        } else if (['CONERR', 'REQERR', 'ERROR', 'END', 'LOOP'].includes(kind)) lost();
      }
    };
  }
  function disconnect() {
    clearTimeout(silence);
    clearTimeout(retry);
    const old = socket;
    socket = null;
    old?.close();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) disconnect(); else connect(); });
  connect();
}
