"use client";

import { useEffect, useState } from "react";
import { calculateFare, FareBreakdown } from "@/lib/calculate";

interface RouteResponse {
  distanceMeters: number;
  durationSeconds: number;
  durationInTrafficSeconds: number;
  startAddress: string;
  endAddress: string;
  summary: string;
}

export default function Home() {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [when, setWhen] = useState<string>(() => toLocalInput(new Date()));
  const [rural, setRural] = useState(false);
  const [phoneBooking, setPhoneBooking] = useState(false);
  const [baggage, setBaggage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [fare, setFare] = useState<FareBreakdown | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null); setRoute(null); setFare(null);
    try {
      const q = new URLSearchParams({ origin, destination });
      const res = await fetch(`/api/route?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao obter rota");
      setRoute(data);
      const f = calculateFare({
        distanceMeters: data.distanceMeters,
        durationSeconds: data.durationSeconds,
        durationInTrafficSeconds: data.durationInTrafficSeconds,
        rural,
        baggageCount: baggage,
        phoneBooking,
        startAt: new Date(when),
      });
      setFare(f);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Taxí<span>metro</span> PT</h1>
      <p className="tagline">Estimativa baseada no tarifário oficial e no trânsito atual.</p>

      <form className="card" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="origin">Origem</label>
          <input id="origin" type="text" placeholder="Ex: Aeroporto de Lisboa"
            value={origin} onChange={(e) => setOrigin(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="destination">Destino</label>
          <input id="destination" type="text" placeholder="Ex: Praça do Comércio, Lisboa"
            value={destination} onChange={(e) => setDestination(e.target.value)} required />
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="when">Início da viagem</label>
            <input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="bag">Bagagens (volumes &gt; 55×35×20 cm)</label>
            <input id="bag" type="number" min={0} max={9}
              value={baggage} onChange={(e) => setBaggage(parseInt(e.target.value || "0", 10))} />
          </div>
        </div>

        <label className="toggle">
          <input type="checkbox" checked={rural} onChange={(e) => setRural(e.target.checked)} />
          <span>Serviço rural / extra-urbano</span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={phoneBooking} onChange={(e) => setPhoneBooking(e.target.checked)} />
          <span>Contratação telefónica</span>
        </label>

        <button className="primary" type="submit" disabled={loading}>
          {loading ? "A calcular…" : "Calcular preço"}
        </button>
        {error && <p className="error">{error}</p>}
      </form>

      {fare && route && (
        <div className="card result">
          <span className="tariff-badge">{fare.tariff.label}</span>
          <div className="total">{fare.total.toFixed(2).replace(".", ",")} €</div>

          <div className="line"><span>De</span><strong>{route.startAddress}</strong></div>
          <div className="line"><span>Para</span><strong>{route.endAddress}</strong></div>
          <div className="line"><span>Distância</span><strong>{fare.km.toFixed(1)} km</strong></div>
          <div className="line"><span>Duração com trânsito</span><strong>{fare.minutos.toFixed(0)} min</strong></div>
          <div className="line"><span>Tempo parado estimado</span><strong>{fare.minutosParado.toFixed(0)} min</strong></div>

          <hr style={{ border: 0, borderTop: "1px solid var(--border)", margin: "8px 0" }} />
          <div className="line"><span>Bandeirada</span><strong>{eur(fare.bandeirada)}</strong></div>
          <div className="line"><span>Distância × {fare.tariff.precoPorKm.toFixed(2)} €/km</span><strong>{eur(fare.custoDistancia)}</strong></div>
          <div className="line"><span>Espera × {fare.tariff.precoPorHora.toFixed(2)} €/h</span><strong>{eur(fare.custoTempoParado)}</strong></div>
          {fare.suplementoBagagem > 0 && (
            <div className="line"><span>Bagagem</span><strong>{eur(fare.suplementoBagagem)}</strong></div>
          )}
          {fare.suplementoTelefone > 0 && (
            <div className="line"><span>Contratação telefónica</span><strong>{eur(fare.suplementoTelefone)}</strong></div>
          )}
          {fare.minimoAplicado && (
            <div className="line"><span>Tarifa mínima aplicada</span><strong>{eur(fare.tariff.tarifaMinima)}</strong></div>
          )}
        </div>
      )}

      <p className="footer">
        Valores indicativos com base na convenção tarifária DGAE / ANTRAL / FPT.
        Os preços reais cobrados podem variar e devem ser confirmados no taxímetro.
      </p>
    </main>
  );
}

function eur(n: number) { return `${n.toFixed(2).replace(".", ",")} €`; }

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
