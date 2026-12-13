import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EQUIP, DAYS, SLOTS, ALL, generate, recommend } from './data';

const KEY = 'fittrack';
const INIT = { setup: false, locs: [], loc: null, last: {}, start: {}, series: {}, bw: [], lastDay: -1 };
const today = () => new Date().toISOString().slice(0, 10);

const Btn = ({ t, on, sec, dis }) => (
  <Pressable onPress={on} disabled={dis} style={[c.btn, sec && c.sec, dis && { opacity: 0.4 }]}>
    <Text style={[c.bt, sec && { color: INK }]}>{t}</Text>
  </Pressable>
);
const Chip = ({ t, on, sel }) => (
  <Pressable onPress={on} style={[c.chip, sel && c.chipOn]}><Text style={[c.ct, sel && { color: '#fff' }]}>{t}</Text></Pressable>
);
const Screen = ({ children }) => <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>{children}</ScrollView>;
const Bars = ({ v }) => {
  const mx = Math.max(...v), mn = Math.min(...v);
  return (
    <View style={c.bars}>
      {v.map((x, i) => <View key={i} style={{ flex: 1, marginHorizontal: 1, backgroundColor: ACC, height: 10 + 70 * ((x - mn) / (mx - mn || 1)) }} />)}
    </View>
  );
};

function Locs({ locs, set }) {
  const up = (i, p) => set(locs.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const tog = (i, e) => up(i, { equip: locs[i].equip.includes(e) ? locs[i].equip.filter(x => x !== e) : [...locs[i].equip, e] });
  return (
    <View>
      {locs.map((l, i) => (
        <View key={l.id} style={c.card}>
          <TextInput style={c.in} value={l.name} onChangeText={t => up(i, { name: t })} placeholder="Location name" />
          <Text style={c.p}>Equipment available here:</Text>
          <View style={c.row}>{Object.keys(EQUIP).map(e => <Chip key={e} t={EQUIP[e]} sel={l.equip.includes(e)} on={() => tog(i, e)} />)}</View>
          {locs.length > 1 && <Btn sec t="Remove location" on={() => set(locs.filter((_, k) => k !== i))} />}
        </View>
      ))}
      <Btn sec t="Add location" on={() => set([...locs, { id: String(Date.now()), name: '', equip: [] }])} />
    </View>
  );
}

function Onboard({ s, save }) {
  const [step, setStep] = useState(0);
  const [locs, setLocs] = useState([{ id: 'home', name: 'Home', equip: [] }, { id: 'ymca', name: 'YMCA', equip: [] }]);
  const [st, setSt] = useState({});
  const slots = Object.values(SLOTS).flat().filter(x => x.ex.some(e => !e.bw));
  if (step === 0)
    return (
      <Screen>
        <Text style={c.h}>Set up your gyms</Text>
        <Text style={c.p}>Add each place you train and check the equipment it has. Workouts use only that equipment.</Text>
        <Locs locs={locs} set={setLocs} />
        <Btn t="Next: strength check" dis={!locs.every(l => l.name.trim())} on={() => setStep(1)} />
      </Screen>
    );
  return (
    <Screen>
      <Text style={c.h}>Strength check</Text>
      <Text style={c.p}>Warm up, then find a weight you can lift about 10 times with 2 reps left in the tank. Enter it in lb (per dumbbell for dumbbell lifts). Skip any you can't test today.</Text>
      {slots.map(sl => (
        <View key={sl.id} style={c.card}>
          <Text style={c.h2}>{sl.ex.find(e => !e.bw).name}</Text>
          <TextInput style={c.in} keyboardType="numeric" placeholder="Weight (lb)" value={st[sl.id] || ''} onChangeText={t => setSt({ ...st, [sl.id]: t })} />
        </View>
      ))}
      <Btn t="Finish setup" on={() => save({ ...s, locs, loc: locs[0].id, setup: true, start: Object.fromEntries(Object.entries(st).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)])) })} />
    </Screen>
  );
}

function Workout({ s, day, eq, onDone, onCancel }) {
  const ex = generate(day, eq);
  const [log, setLog] = useState(() => Object.fromEntries(ex.map(e => [e.id, { w: String(recommend(e, s).w || ''), reps: ['', '', ''] }])));
  const set = (id, p) => setLog(l => ({ ...l, [id]: { ...l[id], ...p } }));
  const finish = () => {
    const n = { ...s, last: { ...s.last }, series: { ...s.series }, lastDay: DAYS.indexOf(day) };
    ex.forEach(e => {
      const reps = log[e.id].reps.map(Number).filter(x => x > 0);
      if (!reps.length) return;
      const weight = e.bw ? 0 : Number(log[e.id].w) || 0;
      n.last[e.id] = { weight, sets: reps.length, reps };
      n.series[e.id] = [...(n.series[e.id] || []), { d: today(), v: e.bw ? Math.max(...reps) : weight }].slice(-30);
    });
    onDone(n);
  };
  return (
    <Screen>
      <Text style={c.h}>{day} day</Text>
      {ex.map(e => {
        const r = recommend(e, s);
        return (
          <View key={e.id} style={c.card}>
            <Text style={c.h2}>{e.name}</Text>
            <Text style={c.p}>Target: {e.bw ? '' : (r.w ? r.w + ' lb × ' : 'pick a weight × ')}{r.reps}+ reps, 3 sets</Text>
            {!e.bw && <TextInput style={c.in} keyboardType="numeric" placeholder="Weight (lb)" value={log[e.id].w} onChangeText={t => set(e.id, { w: t })} />}
            <View style={c.row}>
              {log[e.id].reps.map((x, i) => (
                <TextInput key={i} style={[c.in, { flex: 1 }]} keyboardType="numeric" placeholder={'Set ' + (i + 1)} value={x}
                  onChangeText={t => set(e.id, { reps: log[e.id].reps.map((y, k) => (k === i ? t : y)) })} />
              ))}
            </View>
          </View>
        );
      })}
      <Btn t="Finish workout" on={finish} />
      <Btn sec t="Cancel" on={onCancel} />
    </Screen>
  );
}

function Today({ s, save }) {
  const [loc, setLoc] = useState(s.locs.find(l => l.id === s.loc) ? s.loc : s.locs[0].id);
  const [day, setDay] = useState(DAYS[(s.lastDay + 1) % 3]);
  const [on, setOn] = useState(false);
  const eq = s.locs.find(l => l.id === loc).equip;
  if (on)
    return <Workout s={s} day={day} eq={eq} onCancel={() => setOn(false)}
      onDone={n => { save({ ...n, loc }); setDay(DAYS[(n.lastDay + 1) % 3]); setOn(false); }} />;
  return (
    <Screen>
      <Text style={c.h}>Next up: {DAYS[(s.lastDay + 1) % 3]}</Text>
      <Text style={c.p}>The rotation moves on when you finish a workout, never by the calendar. Cardio goes on your off days.</Text>
      <Text style={c.h2}>Where are you training?</Text>
      <View style={c.row}>{s.locs.map(l => <Chip key={l.id} t={l.name} sel={loc === l.id} on={() => setLoc(l.id)} />)}</View>
      <Text style={c.h2}>Workout</Text>
      <View style={c.row}>{DAYS.map(d => <Chip key={d} t={d} sel={day === d} on={() => setDay(d)} />)}</View>
      <Btn t={'Start ' + day} on={() => setOn(true)} />
    </Screen>
  );
}

function Progress({ s, save }) {
  const [w, setW] = useState('');
  const bw = s.bw.map(x => x.w);
  return (
    <Screen>
      <Text style={c.h}>Progress</Text>
      <View style={c.card}>
        <Text style={c.h2}>Body weight (lb)</Text>
        {bw.length > 0 && <Text style={c.p}>Latest: {bw[bw.length - 1]}</Text>}
        {bw.length > 1 && <Bars v={bw.slice(-14)} />}
        <View style={c.row}>
          <TextInput style={[c.in, { flex: 1 }]} keyboardType="numeric" placeholder="Today's weight" value={w} onChangeText={setW} />
          <Btn t="Add" on={() => { const n = Number(w); if (n > 0) { save({ ...s, bw: [...s.bw, { d: today(), w: n }].slice(-120) }); setW(''); } }} />
        </View>
      </View>
      {Object.keys(s.series).length === 0 && <Text style={c.p}>Finish a workout to see strength charts here.</Text>}
      {Object.keys(s.series).map(id => {
        const v = s.series[id].map(x => x.v), l = s.last[id];
        return (
          <View key={id} style={c.card}>
            <Text style={c.h2}>{ALL[id].name}</Text>
            <Text style={c.p}>Last: {l.weight ? l.weight + ' lb × ' : ''}{l.reps.join(', ')} reps</Text>
            {v.length > 1 && <Bars v={v} />}
          </View>
        );
      })}
    </Screen>
  );
}

function Settings({ s, save }) {
  return (
    <Screen>
      <Text style={c.h}>Gyms and equipment</Text>
      <Locs locs={s.locs} set={l => save({ ...s, locs: l })} />
      <Btn sec t="Copy backup of my data" on={() => { try { navigator.clipboard.writeText(JSON.stringify(s)); } catch (e) {} }} />
    </Screen>
  );
}

export default function App() {
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('Today');
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => setS(v ? { ...INIT, ...JSON.parse(v) } : INIT)).catch(() => setS(INIT));
  }, []);
  const save = n => { setS(n); AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {}); };
  if (!s) return null;
  const body = !s.setup ? <Onboard s={s} save={save} /> : tab === 'Today' ? <Today s={s} save={save} /> : tab === 'Progress' ? <Progress s={s} save={save} /> : <Settings s={s} save={save} />;
  return (
    <SafeAreaView style={c.root}>
      {body}
      {s.setup && <View style={c.tabs}>{['Today', 'Progress', 'Settings'].map(t => <Chip key={t} t={t} sel={tab === t} on={() => setTab(t)} />)}</View>}
    </SafeAreaView>
  );
}

const INK = '#14211a', ACC = '#1f6f4a';
const c = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f3f5f2' },
  h: { fontSize: 26, fontWeight: '700', color: INK, marginBottom: 8 },
  h2: { fontSize: 18, fontWeight: '600', color: INK, marginTop: 8, marginBottom: 6 },
  p: { fontSize: 15, color: '#43524a', marginBottom: 10, lineHeight: 21 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#d9e0da' },
  in: { borderWidth: 1, borderColor: '#b9c4bc', borderRadius: 8, padding: 12, fontSize: 17, marginBottom: 8, marginRight: 6, backgroundColor: '#fff', color: INK },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 },
  btn: { backgroundColor: ACC, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 6, marginBottom: 6 },
  sec: { backgroundColor: '#e4eae5' },
  bt: { color: '#fff', fontSize: 17, fontWeight: '600' },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#e4eae5', marginRight: 8, marginBottom: 8 },
  chipOn: { backgroundColor: ACC },
  ct: { color: INK, fontSize: 15 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 84, marginBottom: 10 },
  tabs: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 10, paddingHorizontal: 8, borderTopWidth: 1, borderColor: '#d9e0da', backgroundColor: '#fff' },
});
