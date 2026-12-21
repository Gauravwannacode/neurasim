import { useEffect, useMemo, useRef } from "react";
import { MODEL_COLORS, simulationKey, type InputSource, type Network, type Population, type Synapse } from "../../lib/network";
import { useNetworkStore } from "../../lib/store";
import { useSimStore } from "../../lib/simStore";
import { inputShade } from "../../lib/colors";

const IZH_CLASSES: [string, number, number, number, number][] = [
  ["regular-spiking cortical neurons (they fire steadily, slowing a little)", 0.02, 0.2, -65, 8],
  ["intrinsically bursting neurons (a burst of spikes, then single spikes)", 0.02, 0.2, -55, 4],
  ["chattering neurons (fast repeated bursts)", 0.02, 0.2, -50, 2],
  ["fast-spiking interneurons (high, steady firing; typical inhibitory cells)", 0.1, 0.2, -65, 2],
  ["low-threshold spiking interneurons", 0.02, 0.25, -65, 2],
];

const n = (v: number | undefined | null, digits = 1) => Number((v ?? 0).toFixed(digits)).toString();
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function whatPopulationIs(p: Population): string[] {
  const q = p.params;
  const lines: string[] = [];
  if (p.model === "lif") {
    lines.push(
      `${plural(p.count, "leaky integrate-and-fire neuron")}. Each one adds up the current that arrives, leaks it away slowly (time constant ${n(q.tau_m ?? 20)} ms), and fires a spike when its voltage reaches ${n(q.v_th)} mV. It then drops to ${n(q.v_reset ?? -70)} mV and cannot fire again for ${n(q.t_ref)} ms.`,
    );
    if ((q.adapt_b ?? 0) > 0) lines.push(`Each spike tires it a little (adaptation ${n(q.adapt_b)} mV, recovering over ${n(q.tau_w ?? 100)} ms), so steady input makes it slow down.`);
  } else if (p.model === "izhikevich") {
    const match = IZH_CLASSES.find(([, a, b, c, d]) => q.a === a && q.b === b && q.c === c && q.d === d);
    lines.push(
      `${plural(p.count, "Izhikevich neuron")}, set up as ${match ? match[0] : `a custom firing type (a=${q.a}, b=${q.b}, c=${q.c}, d=${q.d})`}. A spike is counted when the voltage peaks at ${n(q.v_th)} mV; it then resets to ${n(q.c)} mV.`,
    );
  } else {
    lines.push(
      `${plural(p.count, "Hodgkin-Huxley neuron")}: the most detailed model here, with real sodium and potassium channels. Nobody programs the spike; it emerges from the channels opening and closing. A spike is counted when the voltage rises past ${n(q.v_th)} mV.`,
    );
  }
  if (q.bias) lines.push(`It also gets a constant ${q.bias > 0 ? "push" : "pull"} of ${n(Math.abs(q.bias))} (in the model's current units), so it ${q.bias > 0 ? "can fire even with no input" : "is harder to excite"}.`);
  if (q.noise) lines.push(`Random noise (σ ${n(q.noise)}) jitters its input, like the background chatter of a real brain.`);
  return lines;
}

function whatInputIs(i: InputSource): string {
  const window = i.start_ms || i.stop_ms != null ? ` It is on from ${n(i.start_ms, 0)} ms${i.stop_ms != null ? ` to ${n(i.stop_ms, 0)} ms` : " onwards"}.` : "";
  if (i.kind === "poisson") return `${plural(i.count, "input neuron")} firing at random, ${n(i.rate_hz)} spikes per second each on average, like noisy signals from the senses.${window}`;
  if (i.kind === "rate") return `${plural(i.count, "input neuron")} firing like clockwork, at rates spread from ${n(i.rate_hz)} to ${n(i.rate_max_hz ?? i.rate_hz)} Hz across the group. Together they encode a value as how fast they fire (a rate code).${window}`;
  const spikes = (i.pattern ?? []).reduce((a, r) => a + r.length, 0);
  return `${plural(i.count, "input neuron")} replaying a fixed pattern of ${plural(spikes, "spike")}${i.period_ms ? `, repeated every ${n(i.period_ms, 0)} ms` : ""}. Here the timing, not the rate, carries the message.${window}`;
}

function whatSynapseDoes(s: Synapse, net: Network): string[] {
  const all = [...net.populations, ...net.inputs];
  const src = all.find((x) => x.id === s.source);
  const tgt = net.populations.find((x) => x.id === s.target);
  if (!src || !tgt) return [];
  const fanIn = Math.max(0, Math.round(s.p_connect * src.count - (s.source === s.target && !s.allow_autapses ? s.p_connect : 0)));
  const sign = s.weight < 0 ? "inhibits" : "excites";
  const size = tgt.model === "lif" ? `${s.weight < 0 ? "lowers" : "raises"} its voltage by about ${n(Math.abs(s.weight) * 0.6)} mV` : `delivers a current of ${n(Math.abs(s.weight))}`;
  const lines = [
    `${s.source === s.target ? `${src.label || src.id} ${sign} itself (recurrent connections).` : `${src.label || src.id} ${sign} ${tgt.label || tgt.id}.`} Each receiving neuron listens to about ${plural(fanIn, "sender")} (connection chance ${Math.round(s.p_connect * 100)}%). Every spike arrives ${n(s.delay_ms)} ms later and ${size}.`,
  ];
  if (s.plasticity === "stdp")
    lines.push(`It learns (STDP): a link gets stronger when its spike arrives just before the receiving neuron fires, and weaker when it arrives just after, staying between ${n(s.stdp.w_min)} and ${n(s.stdp.w_max)}.`);
  return lines;
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${28 - (v / max) * 26}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" role="img" aria-label={`Firing rate over the run, peak ${n(max)} Hz`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function verdict(rate: number): string | null {
  if (rate === 0) return "It never fired. Try a stronger incoming weight, more connections, or a lower threshold.";
  if (rate > 250) return "It fired almost as fast as it can, so it is saturated. Inhibition or weaker inputs would make it informative again.";
  return null;
}

/** Plain-English account of what every part of the network is and how it behaved in the latest run. */
export default function Explain() {
  const network = useNetworkStore((s) => s.network);
  const selection = useNetworkStore((s) => s.selection);
  const select = useNetworkStore((s) => s.select);
  const { network: runNetwork, summary, rates } = useSimStore();
  useSimStore((s) => s.version);
  const fresh = useMemo(() => !!runNetwork && !!summary && simulationKey(runNetwork) === simulationKey(network), [runNetwork, summary, network]);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selection) list.current?.querySelector(`[data-part="${CSS.escape(selection.id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selection]);

  const incoming = (id: string) => network.synapses.filter((s) => s.target === id);
  const outgoing = (id: string) => network.synapses.filter((s) => s.source === id);
  const label = (id: string) => [...network.populations, ...network.inputs].find((x) => x.id === id)?.label || id;

  const Card = ({ id, kind, title, color, children }: { id: string; kind: "population" | "input" | "synapse"; title: string; color: string; children: React.ReactNode }) => {
    const active = selection?.id === id;
    return (
      <button
        type="button"
        data-part={id}
        onClick={() => select({ kind, id })}
        aria-pressed={active}
        className={`block w-full rounded-xl border p-3 text-left transition ${active ? "border-white/60 bg-ink-800" : "border-ink-700 hover:border-ink-600"}`}
      >
        <span className="flex items-center gap-2 font-semibold text-bone"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />{title}</span>
        <span className="mt-1.5 block space-y-1.5 text-sm leading-relaxed text-slate-300">{children}</span>
      </button>
    );
  };

  const lastRun = (id: string, color: string) => {
    if (!fresh || !summary) return null;
    const rate = summary.mean_rates[id] ?? 0;
    const note = verdict(rate);
    return (
      <span className="block rounded-lg bg-ink-950/60 p-2">
        <span className="flex justify-between text-xs text-slate-400"><span>Last run</span><span className="font-mono text-slate-200">{n(rate)} Hz average</span></span>
        {rates[id]?.length > 1 && <Sparkline values={rates[id]} color={color} />}
        {note && <span className="mt-1 block text-xs text-amber-200">{note}</span>}
      </span>
    );
  };

  let popIndex = 0;
  let inIndex = 0;
  return (
    <div ref={list} className="space-y-3 p-4">
      <p className="text-sm leading-relaxed text-slate-300">
        {plural(network.inputs.length, "input group")} feed {plural(network.populations.length, "neuron population")} through {plural(network.synapses.length, "connection")}.
        {fresh ? " Rates come from the latest run." : " Run the network to see how each part behaves."}
      </p>
      {network.inputs.map((i) => {
        const color = inputShade(inIndex++);
        return (
          <Card key={i.id} id={i.id} kind="input" title={i.label || i.id} color={color}>
            <span className="block">{whatInputIs(i)}</span>
            {outgoing(i.id).length > 0 ? <span className="block text-slate-400">Feeds {outgoing(i.id).map((s) => label(s.target)).join(", ")}.</span> : <span className="block text-amber-200">Not connected to anything yet, so it has no effect.</span>}
            {lastRun(i.id, color)}
          </Card>
        );
      })}
      {network.populations.map((p) => {
        const color = MODEL_COLORS[p.model];
        popIndex++;
        const ins = incoming(p.id);
        return (
          <Card key={p.id} id={p.id} kind="population" title={p.label || p.id} color={color}>
            {whatPopulationIs(p).map((t) => <span key={t} className="block">{t}</span>)}
            <span className="block text-slate-400">
              {ins.length ? `Listens to ${ins.map((s) => `${label(s.source)} (${s.weight < 0 ? "inhibitory" : "excitatory"})`).join(", ")}.` : "Nothing feeds it, so it only fires if it has a bias current."}
            </span>
            {lastRun(p.id, color)}
          </Card>
        );
      })}
      {network.synapses.map((s) => (
        <Card key={s.id} id={s.id} kind="synapse" title={`${label(s.source)} → ${label(s.target)}`} color={s.weight < 0 ? "rgb(var(--inh))" : "rgb(var(--exc))"}>
          {whatSynapseDoes(s, network).map((t) => <span key={t} className="block">{t}</span>)}
        </Card>
      ))}
      {popIndex === 0 && <p className="text-sm text-slate-400">Add a neuron population from the left to get started.</p>}
    </div>
  );
}
