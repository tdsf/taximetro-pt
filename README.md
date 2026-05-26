# Taxímetro PT

PWA para estimar o preço de uma viagem de táxi em Portugal com base no
tarifário oficial e no trânsito em tempo real (Google Directions API).

## Funcionalidades

- Cálculo de tarifas T1–T4 (diurno/noturno, urbano/rural) com seleção automática
  conforme a data/hora de início da viagem.
- Distância e duração obtidas da Google Directions API com `traffic_model=best_guess`.
- Estimativa do tempo em marcha lenta (cobra ao preço/hora de espera).
- Suplementos de bagagem e contratação telefónica.
- Instalável como PWA (manifest + service worker).
- Pronto para empacotar em app iOS via Capacitor numa fase seguinte.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Google Maps Directions API (proxied por uma route handler para esconder a chave)

## Setup

```bash
npm install
cp .env.example .env.local
# preenche GOOGLE_MAPS_API_KEY
npm run dev
```

Abre <http://localhost:3000>.

### Chaves Google

1. Cria um projeto na Google Cloud Console.
2. Ativa as APIs **Directions API** e (opcional) **Places API**.
3. Cria uma chave restrita por IP/domínio e coloca em `GOOGLE_MAPS_API_KEY`.

## Tarifário

Os valores aplicados encontram-se em [`lib/tariffs.ts`](lib/tariffs.ts) e
seguem a convenção tarifária DGAE / ANTRAL / FPT em vigor desde 01/2024
(com revisão em 06/2024). Identificação técnica de viaturas:
**Portaria n.º 451/2023**. Antes de produção devem ser confirmados em
<https://www.gov.pt>.

## Roadmap

- [ ] Autocomplete de moradas com Places API.
- [ ] Tabela de feriados nacionais para escolher T2/T4 automaticamente.
- [ ] Cálculo de portagens (Via Verde).
- [ ] App iOS via Capacitor partilhando o mesmo código.
- [ ] Histórico de viagens (offline, IndexedDB).

## Licença

MIT
