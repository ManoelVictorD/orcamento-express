/**
 * Perfil — os dados do prestador que saem no timbre de todo orçamento.
 *
 * Fica salvo só no aparelho. Preencher aqui evita digitar os mesmos dados
 * em cada orçamento — o construtor já traz tudo preenchido.
 */
import { useEffect, useState } from 'react';
import { loadProviderProfile, saveProviderProfile } from '../db/db';
import { providerInputSchema } from '../lib/schemas';
import { Button, Card, Field, inputClassName } from '../components/ui';

export function Perfil() {
  const [name, setName] = useState('');
  const [trade, setTrade] = useState('');
  const [phone, setPhone] = useState('');
  const [document, setDocument] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadProviderProfile()
      .then((profile) => {
        if (profile) {
          setName(profile.name);
          setTrade(profile.trade);
          setPhone(profile.phone);
          setDocument(profile.document);
        }
      })
      .catch(() => setError('Não foi possível carregar o perfil.'))
      .finally(() => setLoaded(true));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const parsed = providerInputSchema.safeParse({ document, name, phone, trade });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }
    try {
      await saveProviderProfile(parsed.data);
      setNotice('Perfil salvo — seus próximos orçamentos já saem com esses dados.');
    } catch {
      setError('Não foi possível salvar o perfil. Tente novamente.');
    }
  }

  if (!loaded) {
    return <p className="text-sm text-ink-soft">Carregando perfil…</p>;
  }

  return (
    <Card>
      <h2 className="font-display text-xl font-bold text-sage-900">Meu perfil — prestador</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Esses dados aparecem no timbre de todo orçamento. Nada sai do seu aparelho.
      </p>
      <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Seu nome / nome do negócio">
          <input
            className={inputClassName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: João Silva — Reformas"
            maxLength={80}
            autoComplete="name"
          />
        </Field>
        <Field label="Ofício / especialidade" hint="Ex.: Pedreiro, Eletricista, Designer.">
          <input
            className={inputClassName}
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder="Ex.: Pedreiro"
            maxLength={80}
            autoComplete="off"
          />
        </Field>
        <Field label="WhatsApp / telefone" hint="Ex.: (31) 99999-0000.">
          <input
            className={inputClassName}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(31) 99999-0000"
            inputMode="tel"
            maxLength={20}
            autoComplete="tel"
          />
        </Field>
        <Field label="CPF / CNPJ (opcional)" hint="Aparece no timbre, se preenchido.">
          <input
            className={inputClassName}
            value={document}
            onChange={(e) => setDocument(e.target.value)}
            placeholder="000.000.000-00"
            maxLength={30}
            autoComplete="off"
          />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary">
            Salvar perfil
          </Button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm font-semibold text-sage-800">
          {notice}
        </p>
      )}
    </Card>
  );
}
