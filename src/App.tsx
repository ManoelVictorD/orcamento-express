/**
 * App — Orçamento Express.
 *
 * PWA 100% local: catálogo, orçamentos e perfil vivem no IndexedDB do
 * aparelho. Sem conta, sem servidor, sem envio de dado para terceiros.
 * Funciona offline depois da primeira visita.
 */
import { useEffect, useState } from 'react';
import { seedCatalogIfEmpty } from './db/db';
import { QuoteBuilder } from './components/QuoteBuilder';
import { Catalogo } from './pages/Catalogo';
import { Historico } from './pages/Historico';
import { Perfil } from './pages/Perfil';

type Tab = 'novo' | 'catalogo' | 'historico' | 'perfil';

const TABS: { id: Tab; label: string }[] = [
  { id: 'novo', label: 'Novo orçamento' },
  { id: 'catalogo', label: 'Catálogo' },
  { id: 'historico', label: 'Histórico' },
  { id: 'perfil', label: 'Meu perfil' },
];

export default function App() {
  useEffect(() => { document.getElementById('carregando-inicial')?.remove(); }, []);
  const [tab, setTab] = useState<Tab>('novo');
  const [seedError, setSeedError] = useState('');

  useEffect(() => {
    seedCatalogIfEmpty().catch(() => {
      setSeedError('Não foi possível carregar os itens de exemplo do catálogo.');
    });
  }, []);

  return (
    <div className="paper-texture min-h-screen bg-paper text-ink">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-sage-900 focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>

      <header className="border-b-4 border-terra-600 bg-sage-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-terra-300">
                Para quem vive do ofício
              </p>
              <h1 className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">
                Orçamento Express
              </h1>
              <p className="mt-2 max-w-xl text-sm text-sage-100">
                Orçamento profissional em PDF, em minutos, no celular — sem planilha, sem papel
                rabiscado e sem precificar no chute.
              </p>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-right text-xs leading-relaxed text-white/90">
              <p>
                <strong className="text-terra-100">100% offline</strong> · seus dados ficam no seu
                aparelho
              </p>
              <p>Nada é enviado para servidor nenhum.</p>
            </div>
          </div>

          <nav className="mt-6 flex flex-wrap gap-2" aria-label="Seções do app">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terra-300 ${
                  tab === t.id
                    ? 'bg-terra-600 text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {seedError && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
            {seedError}
          </p>
        )}
        {tab === 'novo' && <QuoteBuilder />}
        {tab === 'catalogo' && <Catalogo />}
        {tab === 'historico' && <Historico />}
        {tab === 'perfil' && <Perfil />}
      </main>

      <footer className="border-t border-stone-200 py-6">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs leading-relaxed text-ink-soft sm:px-6">
          <p>
            <strong className="text-sage-900">Orçamento Express</strong> — feito para quem
            trabalha com as mãos e cobra pelo valor do serviço.
          </p>
          <p className="mt-1">
            Código aberto (MIT) · sem conta · sem rastreador · funciona offline · os valores são
            de responsabilidade de quem emite o orçamento — confira antes de enviar.
          </p>
        </div>
      </footer>
    </div>
  );
}
