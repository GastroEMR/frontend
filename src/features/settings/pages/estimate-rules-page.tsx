import { useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { Link, useNavigate } from 'react-router-dom';
import { CustomButton, CustomCheckbox, CustomInput, CustomLabel, CustomRadio, CustomSelect, MaterialSymbol, listPageSx, listToolbarSx } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { COPAY_TYPES, NETWORK_RULE, OTHER_BILLERS, PAYMENT_RULE, PLAN_RULES, SCREENING_RULE, VISIT_KINDS, WARNINGS, type CopayType, type EstimateRules, type OtherBiller, type VisitKind, type WarningId } from '../data/estimate-rules';
import { rulesLock, useEstimateRules } from '../hooks/use-estimate-rules';
import { wrongEstimates } from '../../schedule/hooks/use-coverage-run';
import PriceImport from '../components/price-import';
import { footSx, headingSx, matrixSx, quietSx, rowSx, scrollSx, sectionSx, sheetSx } from './estimate-rules-styles';

/** The simulated wait for a save. */
const SAVE_MS = 700;

function Section({ title, why, children }: { title: string; why: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={sectionSx}>
      <div>
        <Typography component="h2" sx={headingSx}>{title}</Typography>
        <Typography sx={[quietSx, { mt: 0.5 }]}>{why}</Typography>
      </div>
      <Box sx={{ display: 'grid', gap: 1.5, alignContent: 'start' }}>{children}</Box>
    </Box>
  );
}

const removeSx = { mb: '2px', color: palette.neutral['60'] } as const;
let next = 0;
const newId = () => `new-${next += 1}`;

/**
 * Settings → Estimate Rules: what the insurance agent needs from the biller before it prices a visit. A design on sample
 * data (`data/estimate-rules.ts`). The cash prices reach the coverage run; the other rules are kept on this screen.
 */
export default function EstimateRulesPage() {
  const navigate = useNavigate();
  const { saved, save } = useEstimateRules();
  const [rules, setRules] = useState(saved!);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const { showSuccess, snackbar } = useSnackbar();
  const set = (part: Partial<EstimateRules>) => setRules({ ...rules, ...part });
  const unchanged = JSON.stringify(rules) === JSON.stringify(saved);
  const lock = rulesLock(rules);
  const wrong = wrongEstimates();

  const submit = () => {
    setTried(true);
    if (lock) return;
    setSaving(true);
    window.setTimeout(() => { save(rules); setSaving(false); setTried(false); showSuccess('Estimate rules saved. The coverage run uses the new cash prices.'); }, SAVE_MS);
  };
  const toggleOther = (kind: VisitKind, who: OtherBiller, on: boolean) => set({ others: { ...rules.others, [kind]: OTHER_BILLERS.filter((name) => (name === who ? on : rules.others[kind].includes(name))) } });
  const toggleBlock = (id: WarningId, on: boolean) => set({ blocks: WARNINGS.map((warning) => warning.id).filter((name) => (name === id ? on : rules.blocks.includes(name))) });

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton aria-label="Back to settings" onClick={() => navigate('/settings')} sx={{ color: palette.text.primary, p: 0.75 }}>
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>
          <Typography component="h1" sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>Estimate Rules</Typography>
          <TonePill tone="neutral" label="Simulated" />
        </Box>
        <Typography sx={quietSx}>The insurance agent prices every visit on the <Box component={Link} to="/schedule/coverage" sx={{ fontWeight: 600, color: palette.primary.main }}>Coverage run</Box> with these.</Typography>
      </Box>

      <Box component="form" noValidate sx={sheetSx} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Box sx={scrollSx}>
          <Section title="Codes for each kind of visit" why="A visit booked before staff code it is priced with these. Codes staff enter on the appointment always win.">
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 1.5 }}>
              {VISIT_KINDS.map((kind) => (
                <Box key={kind}>
                  <CustomLabel label={kind} />
                  <CustomInput name={`codes-${kind}`} placeholder="CPT codes, with a comma between" value={rules.codes[kind]} bgWhite hasError={tried && !/^\d{5}(\s*,\s*\d{5})*$/.test(rules.codes[kind].trim())} onChange={(event) => set({ codes: { ...rules.codes, [kind]: event.target.value } })} />
                </Box>
              ))}
            </Box>
          </Section>

          <Section title="Cash items" why="Not covered by any plan. The patient pays the practice a flat price, and the deductible and yearly maximum do not apply.">
            {rules.cash.map((item, i) => (
              <Box key={item.id} sx={rowSx}>
                <Box sx={{ flex: '1 1 240px' }}>
                  {i === 0 ? <CustomLabel label="Item" /> : null}
                  <CustomInput name={`cash-name-${item.id}`} placeholder="Name on the estimate" value={item.name} bgWhite hasError={tried && !item.name.trim()} onChange={(event) => set({ cash: rules.cash.map((row) => (row.id === item.id ? { ...row, name: event.target.value } : row)) })} />
                </Box>
                <Box sx={{ flex: '0 1 130px' }}>
                  {i === 0 ? <CustomLabel label="Flat price ($)" /> : null}
                  <CustomInput name={`cash-price-${item.id}`} placeholder="0.00" value={item.price} isDecimal maxDecimals={2} bgWhite hasError={tried && !/^\d+(\.\d{1,2})?$/.test(item.price.trim())} onChange={(event) => set({ cash: rules.cash.map((row) => (row.id === item.id ? { ...row, price: event.target.value } : row)) })} />
                </Box>
                <IconButton aria-label={`Remove ${item.name || 'this cash item'}`} sx={removeSx} onClick={() => set({ cash: rules.cash.filter((row) => row.id !== item.id) })}><MaterialSymbol name="delete" size={20} /></IconButton>
              </Box>
            ))}
            {rules.cash.length ? null : <Typography sx={quietSx}>No cash items. Every line on an estimate goes to the plan.</Typography>}
            <div><CustomButton variant="outline" sx={buttonMd} onClick={() => set({ cash: [...rules.cash, { id: newId(), name: '', price: '' }] })}>Add cash item</CustomButton></div>
          </Section>

          <Section title="Billed by others" why="These send their own bills. The agent never adds them to our amount, and tells the patient to expect them.">
            <Box component="table" sx={matrixSx}>
              <thead><tr><th scope="col">Visit</th>{OTHER_BILLERS.map((who) => <th key={who} scope="col">{who}</th>)}</tr></thead>
              <tbody>
                {VISIT_KINDS.map((kind) => (
                  <tr key={kind}>
                    <td>{kind}</td>
                    {OTHER_BILLERS.map((who) => (
                      <td key={who}><Box sx={{ display: 'inline-flex' }}><CustomCheckbox showText={false} aria-label={`${who} bills separately for ${kind}`} checked={rules.others[kind].includes(who)} onChange={(on) => toggleOther(kind, who, on)} /></Box></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Box>
          </Section>

          <Section title="Codes not billed together" why="Only one code of a pair is billed for a visit. The estimate shows a range, not the two added up.">
            {rules.pairs.map((pair, i) => (
              <Box key={pair.id} sx={rowSx}>
                {(['first', 'second'] as const).map((side) => (
                  <Box key={side} sx={{ flex: '0 1 150px' }}>
                    {i === 0 ? <CustomLabel label={side === 'first' ? 'Code' : 'Or code'} /> : null}
                    <CustomInput name={`pair-${side}-${pair.id}`} placeholder="CPT code" value={pair[side]} isNumeric maxLength={5} bgWhite hasError={tried && (!/^\d{5}$/.test(pair[side].trim()) || pair.first.trim() === pair.second.trim())} onChange={(event) => set({ pairs: rules.pairs.map((row) => (row.id === pair.id ? { ...row, [side]: event.target.value } : row)) })} />
                  </Box>
                ))}
                <IconButton aria-label={`Remove the pair ${pair.first} and ${pair.second}`} sx={removeSx} onClick={() => set({ pairs: rules.pairs.filter((row) => row.id !== pair.id) })}><MaterialSymbol name="delete" size={20} /></IconButton>
              </Box>
            ))}
            {rules.pairs.length ? null : <Typography sx={quietSx}>No pairs. Every code on a visit is added up.</Typography>}
            <div><CustomButton variant="outline" sx={buttonMd} onClick={() => set({ pairs: [...rules.pairs, { id: newId(), first: '', second: '' }] })}>Add pair</CustomButton></div>
          </Section>

          <Section title="Copay" why="Plans name several copays. The agent uses the one chosen here for each kind of visit.">
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 1.5 }}>
              {VISIT_KINDS.map((kind) => (
                <Box key={kind}>
                  <CustomLabel label={kind} />
                  <CustomSelect name={`copay-${kind}`} placeholder="Select" ariaLabel={`Copay used for ${kind}`} value={rules.copay[kind]} items={COPAY_TYPES.map((type) => ({ value: type, label: type }))} enableDeselect={false} searchable={false} onChange={(event) => set({ copay: { ...rules.copay, [kind]: event.target.value as CopayType } })} />
                </Box>
              ))}
            </Box>
            <Box role="radiogroup" aria-label="When the yearly maximum is met" sx={{ display: 'grid', gap: 0.5 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.neutral['80'] }}>When the yearly maximum is already met</Typography>
              <CustomRadio name="at-maximum" label="Collect nothing" supportingText="The estimate says $0 and asks the biller to verify." checked={rules.atMaximum === 'nothing'} onChange={() => set({ atMaximum: 'nothing' })} />
              <CustomRadio name="at-maximum" label="Still collect the visit copay" supportingText="Some plans keep the copay after the maximum." checked={rules.atMaximum === 'copay'} onChange={() => set({ atMaximum: 'copay' })} />
            </Box>
          </Section>

          <Section title="Rules set by the practice" why="The agent applies these to every estimate. They are not choices on this screen.">
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 0.75, fontSize: 14, color: palette.neutral['80'], '& li': { display: 'flex', alignItems: 'flex-start', gap: 1 } }}>
              {[SCREENING_RULE, PAYMENT_RULE, NETWORK_RULE].map((rule) => <li key={rule}><MaterialSymbol name="lock" size={18} />{rule}</li>)}
            </Box>
          </Section>

          <Section title="What each plan needs" why="Payers often leave the referral and the authorization out of their answer. The agent reads them from this list, and says so on the Coverage run. A plan or procedure with no rule goes to billing.">
            <Box component="table" sx={matrixSx}>
              <thead><tr><th scope="col">Plan</th><th scope="col">Primary care referral</th><th scope="col">Authorization needed for</th></tr></thead>
              <tbody>
                {PLAN_RULES.map(({ plan, referral, authorization }) => <tr key={plan}><td>{plan}</td><td>{referral}</td><td>{authorization}</td></tr>)}
              </tbody>
            </Box>
            <Typography sx={quietSx}>Sample rows, shown to read. Billing adds a row when a plan&apos;s rule is confirmed with the payer.</Typography>
          </Section>

          <Section title="Warnings that stop an estimate" why="With one of these open, the estimate is not sent and goes to a person. The first three always stop it: a missing number is never read as $0.">
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.neutral['80'] }}>Always stop it</Typography>
              <Box component="ul" sx={{ m: '6px 0 0', p: 0, listStyle: 'none', display: 'grid', gap: 0.75, fontSize: 14, color: palette.neutral['80'], '& li': { display: 'flex', alignItems: 'center', gap: 1 } }}>
                {WARNINGS.filter((warning) => 'always' in warning).map((warning) => <li key={warning.id}><MaterialSymbol name="lock" size={18} />{warning.label}</li>)}
              </Box>
            </Box>
            <Box role="group" aria-label="Also stop it for" sx={{ display: 'grid', gap: 0.5 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.neutral['80'] }}>Also stop it for</Typography>
              {WARNINGS.filter((warning) => !('always' in warning)).map((warning) => (
                <CustomCheckbox key={warning.id} label={warning.label} checked={rules.blocks.includes(warning.id)} onChange={(on) => toggleBlock(warning.id, on)} />
              ))}
            </Box>
          </Section>

          <Section title="Price list from a scan" why="A price list often arrives as a scan. The agent shows what it read, row by row, before any estimate uses it. A person from billing corrects what was misread and confirms.">
            <PriceImport />
          </Section>

          <Section title="Estimates reported as wrong" why="Staff report a sent estimate that turned out wrong, on the Coverage run. Read these each week and change the rules above where one keeps coming back.">
            {wrong.length ? (
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1, fontSize: 14, color: palette.neutral['80'] }}>
                {wrong.map((row) => <li key={row.id}><strong>{row.name}</strong>: sent {row.sent}, should have been {row.right}. {row.reason}.</li>)}
              </Box>
            ) : <Typography sx={quietSx}>None reported.</Typography>}
          </Section>
        </Box>

        <Box sx={footSx}>
          {tried && lock ? <Typography role="alert" sx={{ mr: 'auto', fontSize: 14, color: palette.negative['70'] }}>{lock}</Typography> : <Typography sx={[quietSx, { mr: 'auto' }]}>In this demo the cash prices reach the Coverage run. The other rules are kept on this screen.</Typography>}
          <CustomButton variant="outline" sx={buttonMd} disabled={unchanged || saving} onClick={() => { setRules(saved!); setTried(false); }}>Discard changes</CustomButton>
          <CustomButton type="submit" sx={buttonMd} disabled={unchanged} loading={saving}>Save rules</CustomButton>
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
