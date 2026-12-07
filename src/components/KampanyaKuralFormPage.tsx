/**
 * @file KampanyaKuralFormPage.tsx
 * @description
 * BaseCardPage tabanlı Kampanya Kural Ekleme / Düzenleme alt sayfası.
 * Slot bazlı set kuralları (SlotNo, SlotAdi, GrupId VEYA dalı), Farklı Grup Sayısı operatörü,
 * Ürün kartı "Genel" alanları ve iki aşamalı Ürün Özelliği (Özellik Tanımı + Değer) seçimini destekler.
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import httpClient from '../services/httpClient';
import { KampanyaKuralDto } from '../dtos/KampanyalarDto';
import { ListPlus, Info, Trash2, PackageCheck, Tag, X, Plus } from 'lucide-react';
import {
    BaseCardPage,
    BaseInput,
    BaseButton,
    BaseSwitch,
    DateInput,
    FieldError,
    UrunGrupSeciciModal,
    TamsayiInput,
    BaseDropdownSecici,
    OzellikTanimSeciciModal,
    DataTable,
    ActionMenu,
    EkleFloatCircleButton,
    type DataTableColumn
} from '@akalin/ui';
import UrunSeciciList from './UrunSeciciList';
import KampanyaKuralDegerSeciciModal from './KampanyaKuralDegerSeciciModal';
import {
    getKampanyaKuralAlanlari,
    getKampanyaKuralAlaniTanimi,
    resolveKuralSeciliOgeler,
    resolveUrunKodlariForKural
} from '../utils/kampanyaKuralAlanlari';

export interface KampanyaKuralRow extends Partial<KampanyaKuralDto> {
    _uid: string;
    _selectedItems?: any[];
}

export interface KampanyaKuralFormPageProps {
    initialData: KampanyaKuralRow | null;
    existingRules?: KampanyaKuralRow[];
    kampanyaAdi?: string;
    onSave: (updatedRule: KampanyaKuralRow) => void;
    onCancel: () => void;
}

const generateGuid = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

const parseFeatureValue = (raw?: string): { ozellikTanimiId?: number; degerlerText: string } => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return { degerlerText: '' };
    if (trimmed.startsWith('{')) {
        try {
            const parsed = JSON.parse(trimmed);
            const vals = Array.isArray(parsed.degerler)
                ? parsed.degerler.join(', ')
                : (parsed.deger || '');
            return { ozellikTanimiId: parsed.ozellikTanimiId ? Number(parsed.ozellikTanimiId) : undefined, degerlerText: vals };
        } catch {}
    }
    if (/^\d+$/.test(trimmed)) {
        return { ozellikTanimiId: Number(trimmed), degerlerText: '' };
    }
    if (trimmed.includes(':')) {
        const [left, right] = trimmed.split(':');
        return {
            ozellikTanimiId: /^\d+$/.test(left.trim()) ? Number(left.trim()) : undefined,
            degerlerText: (right || '').trim()
        };
    }
    return { degerlerText: trimmed };
};

const normalizeSlotName = (name?: string | null): string =>
    (name || '').trim().toLocaleLowerCase('tr-TR');

/**
 * Mevcut seçili değerlerle yeni eklenen öğeleri ID bazında tekilleştirerek birleştirir.
 */
const mergeRuleSelectedItems = (currentRule: KampanyaKuralRow, incomingItems: any[]): { kuralDegeri: string; _selectedItems: any[] } => {
    const existingItems = currentRule._selectedItems && currentRule._selectedItems.length > 0
        ? currentRule._selectedItems
        : (currentRule.kuralDegeri || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((val) => ({ id: val, name: val }));

    const mergedMap = new Map<string, any>();
    for (const item of existingItems) {
        mergedMap.set(String(item.id), item);
    }
    for (const item of incomingItems) {
        mergedMap.set(String(item.id), item);
    }
    const mergedItems = Array.from(mergedMap.values());
    return {
        kuralDegeri: mergedItems.map((item) => item.id).join(','),
        _selectedItems: mergedItems
    };
};

const buildUniqueDefaultSlotName = (
    existingRules: KampanyaKuralRow[],
    currentUid: string,
    preferredSlotNo: number
): string => {
    const used = new Set(
        existingRules
            .filter((r) => r._uid !== currentUid)
            .map((r) => normalizeSlotName(r.slotAdi))
            .filter(Boolean)
    );
    const preferred = `Slot ${preferredSlotNo}`;
    if (!used.has(normalizeSlotName(preferred))) return preferred;
    let counter = 1;
    while (used.has(normalizeSlotName(`Slot ${counter}`))) {
        counter++;
    }
    return `Slot ${counter}`;
};

const KampanyaKuralFormPage: React.FC<KampanyaKuralFormPageProps> = ({
    initialData,
    existingRules = [],
    kampanyaAdi,
    onSave,
    onCancel
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const isUrunSecimRoute = location.pathname.endsWith('/urun-secim');
    const kuralBasePath = location.pathname.replace(/\/urun-secim$/, '');
    const kuralDraftKey = `webakus_kampanya_kural_draft_${kuralBasePath}`;

    const savedDraft = useMemo(() => {
        try {
            const raw = sessionStorage.getItem(kuralDraftKey);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }, [kuralDraftKey]);

    const isEdit = Boolean(initialData || savedDraft?.rule);
    const initialUid = useMemo(
        () => savedDraft?.rule?._uid || initialData?._uid || Math.random().toString(36).substring(7),
        [savedDraft, initialData]
    );

    const [rule, setRule] = useState<KampanyaKuralRow>(() => {
        if (savedDraft?.rule) {
            return savedDraft.rule;
        }
        return {
            _uid: initialUid,
            kuralAlani: 2,
            kuralOperatoru: 1,
            kuralDegeri: '',
            gerekliMiktar: 1,
            slotNo: 1,
            slotAdi: initialData?.slotAdi?.trim() || buildUniqueDefaultSlotName(existingRules, initialUid, initialData?.slotNo && initialData.slotNo > 0 ? initialData.slotNo : 1),
            grupId: undefined,
            _selectedItems: []
        };
    });

    const [slotAdiError, setSlotAdiError] = useState<string>('');

    const [featureTanimId, setFeatureTanimId] = useState<number | undefined>(() => savedDraft?.featureTanimId);
    const [featureTanimAdi, setFeatureTanimAdi] = useState<string>(() => savedDraft?.featureTanimAdi || '');
    const [featureDegerText, setFeatureDegerText] = useState<string>(() => savedDraft?.featureDegerText || '');
    const [isOrBranch, setIsOrBranch] = useState<boolean>(() => Boolean(savedDraft?.isOrBranch));

    const [isLoadingItems, setIsLoadingItems] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [quickCodeInput, setQuickCodeInput] = useState('');
    const [isResolvingCodes, setIsResolvingCodes] = useState(false);
    const [activeModal, setActiveModal] = useState<{ type: number; isMultiSelect: boolean } | null>(null);

    const clearKuralDraft = useCallback(() => {
        try {
            sessionStorage.removeItem(kuralDraftKey);
        } catch {}
    }, [kuralDraftKey]);

    const handleCancelWithCleanup = useCallback(() => {
        clearKuralDraft();
        onCancel();
    }, [clearKuralDraft, onCancel]);

    useEffect(() => {
        if (savedDraft?.rule) return;
        if (initialData) {
            const resolvedSlotNo = initialData.slotNo && initialData.slotNo > 0 ? initialData.slotNo : 1;
            setRule({
                ...initialData,
                slotNo: resolvedSlotNo,
                slotAdi: initialData.slotAdi?.trim() || buildUniqueDefaultSlotName(existingRules, initialData._uid, resolvedSlotNo)
            });
            setSlotAdiError('');
            setIsOrBranch(Boolean(initialData.grupId));

            if (Number(initialData.kuralAlani) === 9 && initialData.kuralDegeri) {
                const parsed = parseFeatureValue(initialData.kuralDegeri);
                setFeatureTanimId(parsed.ozellikTanimiId);
                setFeatureDegerText(parsed.degerlerText);
                if (parsed.ozellikTanimiId) {
                    httpClient.get(`/api/OzellikTanimlari/${parsed.ozellikTanimiId}`)
                        .then((res) => {
                            const item = res.data;
                            setFeatureTanimAdi(item?.ad || item?.Ad || item?.tanim || `#${parsed.ozellikTanimiId}`);
                        })
                        .catch(() => setFeatureTanimAdi(`#${parsed.ozellikTanimiId}`));
                }
            }

            if (initialData.kuralDegeri && (!initialData._selectedItems || initialData._selectedItems.length === 0)) {
                setIsLoadingItems(true);
                resolveKuralSeciliOgeler(initialData.kuralAlani, initialData.kuralDegeri)
                    .then((validItems) => {
                        if (validItems.length > 0) {
                            setRule((prev) => ({ ...prev, _selectedItems: validItems }));
                        }
                    })
                    .finally(() => setIsLoadingItems(false));
            }
        }
    }, [initialData]);

    const updateRule = (field: keyof KampanyaKuralRow, value: any) => {
        setRule((prev) => ({ ...prev, [field]: value }));
    };

    const syncFeatureRule = (tanimId: number | undefined, tanimAdi: string, degerText: string) => {
        const vals = degerText.split(',').map((s) => s.trim()).filter(Boolean);
        if (!tanimId && vals.length === 0) {
            updateRule('kuralDegeri', '');
            updateRule('_selectedItems', []);
            return;
        }
        const jsonVal = JSON.stringify({
            ozellikTanimiId: tanimId || undefined,
            degerler: vals
        });
        const label = tanimAdi
            ? (vals.length > 0 ? `${tanimAdi}: ${vals.join(', ')}` : tanimAdi)
            : vals.join(', ');
        updateRule('kuralDegeri', jsonVal);
        updateRule('_selectedItems', [{ id: tanimId || label, name: label }]);
    };

    const handleSelectItems = (selectedData: any | any[], type: number) => {
        if (!selectedData) return;

        const selectedItems = Array.isArray(selectedData) ? selectedData : [selectedData];
        if (selectedItems.length === 0) return;

        if (type === 9) {
            const first = selectedItems[0];
            const idNum = Number(first.id);
            const name = first.ad || first.Ad || first.tanim || first.Tanim || first.adi || first.Adi || `#${idNum}`;
            setFeatureTanimId(idNum);
            setFeatureTanimAdi(name);
            syncFeatureRule(idNum, name, featureDegerText);
            return;
        }

        const mockItems = selectedItems.map((item) => ({
            id: item.id,
            code: item.kod || item.Kod || item.kodu || item.Kodu || undefined,
            ureticiKodu: item.ureticiKodu || item.UreticiKodu || undefined,
            name: item.ad || item.Ad || item.tanim || item.Tanim || item.adi || item.Adi || `#${item.id}`,
            aciklama: item.aciklama || item.Aciklama || undefined
        }));

        setRule((prev) => ({
            ...prev,
            ...mergeRuleSelectedItems(prev, mockItems)
        }));
    };

    const kuralAlaniOptions = useMemo(
        () => getKampanyaKuralAlanlari().map((alan) => ({ id: alan.id, label: t(alan.label) })),
        [t]
    );

    const selectedAlanTanimi = useMemo(
        () => getKampanyaKuralAlaniTanimi(rule.kuralAlani),
        [rule.kuralAlani]
    );

    const selectedValueRows = useMemo(() => {
        if (rule._selectedItems && rule._selectedItems.length > 0) {
            return rule._selectedItems;
        }
        const raw = (rule.kuralDegeri || '').trim();
        if (!raw) return [];
        if (Number(rule.kuralAlani) === 9 && raw.startsWith('{')) {
            return [{ id: featureTanimId || raw, name: raw }];
        }
        return raw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((val) => ({ id: val, name: val }));
    }, [rule._selectedItems, rule.kuralDegeri, rule.kuralAlani, featureTanimId]);

    const handleRemoveSelectedItem = useCallback((targetId: string | number) => {
        if (Number(rule.kuralAlani) === 9) {
            setFeatureTanimId(undefined);
            setFeatureTanimAdi('');
            setFeatureDegerText('');
            setRule((prev) => ({ ...prev, kuralDegeri: '', _selectedItems: [] }));
            return;
        }
        setRule((prev) => {
            const currentItems = prev._selectedItems && prev._selectedItems.length > 0
                ? prev._selectedItems
                : (prev.kuralDegeri || '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((val) => ({ id: val, name: val }));
            const nextItems = currentItems.filter((item) => String(item.id) !== String(targetId));
            return {
                ...prev,
                _selectedItems: nextItems,
                kuralDegeri: nextItems.map((item) => item.id).join(',')
            };
        });
    }, [rule.kuralAlani]);

    const handleAddQuickCodes = useCallback(async (rawText: string) => {
        const tokens = rawText
            .split(/[\s,;\n\r\t]+/)
            .map((s) => s.trim())
            .filter(Boolean);
        if (tokens.length === 0) return;

        const existingKeys = new Set(
            selectedValueRows.flatMap((row) =>
                [row.id, row.code, row.ureticiKodu]
                    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
                    .map((v) => String(v).trim().toLocaleLowerCase('tr-TR'))
            )
        );

        const uniqueNewTokens: string[] = [];
        const seenBatch = new Set<string>();
        for (const tok of tokens) {
            const lower = tok.toLocaleLowerCase('tr-TR');
            if (!existingKeys.has(lower) && !seenBatch.has(lower)) {
                seenBatch.add(lower);
                uniqueNewTokens.push(tok);
            }
        }

        if (uniqueNewTokens.length === 0) {
            setQuickCodeInput('');
            return;
        }

        setIsResolvingCodes(true);
        try {
            const resolved = await resolveUrunKodlariForKural(uniqueNewTokens);
            setRule((prev) => ({
                ...prev,
                ...mergeRuleSelectedItems(prev, resolved)
            }));
            setQuickCodeInput('');
        } finally {
            setIsResolvingCodes(false);
        }
    }, [selectedValueRows, mergeRuleSelectedItems]);

    const handleOpenValueSelector = useCallback(() => {
        const targetType = Number(rule.kuralAlani) || 2;
        if (targetType === 1) {
            try {
                sessionStorage.setItem(kuralDraftKey, JSON.stringify({
                    rule,
                    featureTanimId,
                    featureTanimAdi,
                    featureDegerText,
                    isOrBranch
                }));
            } catch {}
            navigate(`${kuralBasePath}/urun-secim`, { state: location.state });
            return;
        }
        setActiveModal({
            type: targetType,
            isMultiSelect: true
        });
    }, [rule, kuralDraftKey, featureTanimId, featureTanimAdi, featureDegerText, isOrBranch, navigate, kuralBasePath, location.state]);

    const selectedValueColumns: DataTableColumn<any>[] = useMemo(() => {
        const actionCol: DataTableColumn<any> = {
            id: 'actions',
            width: '60px',
            align: 'right',
            render: (row: any) => (
                <ActionMenu
                    actions={[
                        {
                            label: t('Kaldır'),
                            icon: <Trash2 size={14} />,
                            variant: 'danger',
                            onClick: () => handleRemoveSelectedItem(row.id)
                        }
                    ]}
                />
            )
        };

        if (Number(rule.kuralAlani) === 1) {
            return [
                {
                    id: 'urunKodu',
                    header: t('Ürün Kodu'),
                    width: '160px',
                    render: (row: any) => row.code || row.kod || row.id
                },
                {
                    id: 'ureticiKodu',
                    header: t('Üretici Kodu'),
                    width: '160px',
                    render: (row: any) => row.ureticiKodu || '-'
                },
                {
                    id: 'urunAciklama',
                    header: t('Ürün Açıklama'),
                    render: (row: any) => row.name || row.aciklama || '-'
                },
                actionCol
            ];
        }

        return [
            {
                id: 'kodOrId',
                header: t('Kod / ID'),
                width: '140px',
                render: (row: any) => row.code || row.id
            },
            {
                id: 'deger',
                header: selectedAlanTanimi ? t(selectedAlanTanimi.label) : t('Değer'),
                accessor: 'name'
            },
            actionCol
        ];
    }, [rule.kuralAlani, selectedAlanTanimi, t, handleRemoveSelectedItem]);

    const kuralOperatoruOptions = useMemo(() => {
        const base = [
            { id: 1, label: t('Eşittir') },
            { id: 2, label: t('Eşit Değildir') },
            { id: 10, label: t('Her Biri İçin (Satır/Adet Başına)') },
            { id: 7, label: t('Tümünü İçerir (Her Birinden)') },
            { id: 9, label: t('Herhangi Birini İçerir (Toplamda)') },
            { id: 8, label: t('İçermez') }
        ];
        if (Number(rule.kuralAlani) === 2) {
            base.splice(4, 0, {
                id: 11,
                label: t('kampanya_operator_farkli_grup', 'Farklı Gruplardan En Az N Adet')
            });
        }
        return base;
    }, [rule.kuralAlani, t]);

    const getOperatorExplanation = (opId: number) => {
        switch (Number(opId)) {
            case 1: return t('KuralOperatoru_Esittir_Aciklama');
            case 2: return t('KuralOperatoru_EsitDegildir_Aciklama');
            case 10: return t('KuralOperatoru_HerBiriIcin_Aciklama');
            case 7: return t('KuralOperatoru_Icerir_Aciklama');
            case 9: return t('KuralOperatoru_HerhangiBiriniIcerir_Aciklama');
            case 8: return t('KuralOperatoru_Icermez_Aciklama');
            case 11: return t('kampanya_operator_farkli_grup_aciklama', 'Seçili ürün gruplarından en az Gerekli Miktar kadar FARKLI gruptan ürün alınmasını zorunlu kılar (örn: 2 farklı beyaz eşya grubu).');
            default: return '';
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedSlotAdi = (rule.slotAdi || '').trim();
        if (!trimmedSlotAdi) {
            const msg = t('kampanya_slot_adi_zorunlu', 'Slot adı boş bırakılamaz.');
            setSlotAdiError(msg);
            toast.error(msg);
            return;
        }
        const normalizedTarget = normalizeSlotName(trimmedSlotAdi);
        const duplicate = existingRules.some(
            (r) => r._uid !== rule._uid && normalizeSlotName(r.slotAdi) === normalizedTarget
        );
        if (duplicate) {
            const msg = t('kampanya_slot_adi_benzersiz_hata', 'Bu slot adı aynı kampanya kuralları içinde zaten kullanılıyor. Lütfen eşsiz bir ad giriniz.');
            setSlotAdiError(msg);
            toast.error(msg);
            return;
        }
        setSlotAdiError('');
        setIsSaving(true);
        const preparedRule: KampanyaKuralRow = {
            ...rule,
            slotNo: Number(rule.slotNo) > 0 ? Number(rule.slotNo) : 1,
            slotAdi: trimmedSlotAdi,
            grupId: isOrBranch ? (rule.grupId || generateGuid()) : undefined
        };
        clearKuralDraft();
        onSave(preparedRule);
        setIsSaving(false);
    };

    const pageTitle = isEdit ? t('Kural Düzenle') : t('Yeni Kural');

    if (isUrunSecimRoute) {
        const handleProductSelectionConfirm = (selectedData: any) => {
            const selectedItems = Array.isArray(selectedData) ? selectedData : (selectedData ? [selectedData] : []);
            if (selectedItems.length > 0) {
                const mockItems = selectedItems.map((item) => ({
                    id: item.id,
                    code: item.kod || item.Kod || item.kodu || item.Kodu || undefined,
                    ureticiKodu: item.ureticiKodu || item.UreticiKodu || undefined,
                    name: item.ad || item.Ad || item.tanim || item.Tanim || item.adi || item.Adi || `#${item.id}`,
                    aciklama: item.aciklama || item.Aciklama || undefined,
                    hasCard: true
                }));
                const updatedRule: KampanyaKuralRow = {
                    ...rule,
                    ...mergeRuleSelectedItems(rule, mockItems)
                };
                setRule(updatedRule);
                try {
                    sessionStorage.setItem(kuralDraftKey, JSON.stringify({
                        rule: updatedRule,
                        featureTanimId,
                        featureTanimAdi,
                        featureDegerText,
                        isOrBranch
                    }));
                } catch {}
            }
            navigate(kuralBasePath, { state: location.state });
        };

        return (
            <UrunSeciciList
                inModal={false}
                isMultiSelect={true}
                onSelect={handleProductSelectionConfirm}
                onMultiSelect={handleProductSelectionConfirm}
                onCancel={() => navigate(kuralBasePath, { state: location.state })}
                onClose={() => navigate(kuralBasePath, { state: location.state })}
            />
        );
    }

    return (
        <BaseCardPage
            id="kampanyaKuralForm"
            asForm={true}
            pageTitle={pageTitle}
            recordTitle={kampanyaAdi ? `${kampanyaAdi} — ${pageTitle}` : pageTitle}
            subTrail={[
                { label: t('Sepet ve Ürün Kuralları'), onClick: handleCancelWithCleanup },
                { label: pageTitle, active: true }
            ]}
            onBack={handleCancelWithCleanup}
            onSubmit={handleSubmit}
            isSaving={isSaving}
            enableAiAssistant={false}
            minContentHeight={680}
            extraDropdownActions={[
                {
                    custom: (
                        <div className="px-8 py-4">
                            <BaseSwitch
                                label={t('kampanya_veya_dali_kisa', 'Alternatif (VEYA / OR) Dalı')}
                                checked={isOrBranch}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setIsOrBranch(checked);
                                    updateRule('grupId', checked ? (rule.grupId || generateGuid()) : undefined);
                                }}
                            />
                        </div>
                    )
                }
            ]}
        >
            <div className="flex flex-col flex-1 min-h-0 w-full gap-16 p-16">
                {/* Slot & VEYA (OR) Yapılandırması */}
                    <div className="form-grid">
                        <div>
                            <label className="form-field-label">
                                {t('kampanya_slot_no', 'Bileşen / Slot Numarası')}
                            </label>
                            <TamsayiInput
                                value={rule.slotNo || 1}
                                min={1}
                                onChange={(e) => {
                                    const nextNo = Number(e.target.value) || 1;
                                    setRule((prev) => {
                                        const isAutoName = !prev.slotAdi || /^Slot \d+$/i.test(prev.slotAdi.trim());
                                        return {
                                            ...prev,
                                            slotNo: nextNo,
                                            ...(isAutoName ? { slotAdi: `Slot ${nextNo}` } : {})
                                        };
                                    });
                                    setSlotAdiError('');
                                }}
                                className="w-full"
                            />
                        </div>
                        <div>
                            <label className="form-field-label">
                                {t('kampanya_slot_adi_label', 'Slot Adı')} <span className="text-danger">*</span>
                            </label>
                            <BaseInput
                                type="text"
                                className={slotAdiError ? 'is-invalid' : ''}
                                value={rule.slotAdi || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                    updateRule('slotAdi', e.target.value);
                                    if (slotAdiError) setSlotAdiError('');
                                }}
                                placeholder={t('kampanya_slot_adi_placeholder', 'Örn: Ankastre Fırın, Ankastre Ocak, Davlumbaz')}
                            />
                            <FieldError error={slotAdiError} />
                        </div>
                    </div>

                    <div className="form-grid">
                        <div>
                            <label className="form-field-label">
                                {t('Kural Alanı')}
                            </label>
                            <BaseDropdownSecici
                                options={kuralAlaniOptions}
                                value={rule.kuralAlani}
                                onChange={(id) => {
                                    updateRule('kuralAlani', id);
                                    updateRule('kuralDegeri', '');
                                    updateRule('_selectedItems', []);
                                    setFeatureTanimId(undefined);
                                    setFeatureTanimAdi('');
                                    setFeatureDegerText('');
                                }}
                                placeholder={t('Kural Alanı')}
                            />
                        </div>
                        <div>
                            <label className="form-field-label">
                                {Number(rule.kuralOperatoru) === 11
                                    ? t('kampanya_gerekli_farkli_grup_sayisi', 'Gerekli Farklı Grup Sayısı')
                                    : t('Gerekli Miktar (Adet)')}
                            </label>
                            <TamsayiInput
                                value={rule.gerekliMiktar || 1}
                                onChange={(e) => updateRule('gerekliMiktar', Number(e.target.value) || 1)}
                                className="w-full"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="form-field-label">
                            {t('Operatör')}
                        </label>
                        <BaseDropdownSecici
                            options={kuralOperatoruOptions}
                            value={rule.kuralOperatoru}
                            onChange={(id) => updateRule('kuralOperatoru', id)}
                            placeholder={t('Operatör')}
                        />
                        <div className="operator-info-box mt-8">
                            <Info size={16} className="text-primary mt-2 shrink-0" />
                            <span className="operator-info-text">
                                {getOperatorExplanation(rule.kuralOperatoru || 1)}
                            </span>
                        </div>
                    </div>

                    <div>
                        <div className="flex justify-between items-center mb-6">
                            <label className="form-field-label m-0">
                                {t('Değer Seçimi')}
                            </label>
                            {rule._selectedItems && rule._selectedItems.length > 0 && (
                                <span className="text-12 text-secondary">
                                    {rule._selectedItems.length} {t('Öğe Seçildi')}
                                </span>
                            )}
                        </div>

                        {selectedAlanTanimi?.editorType === 'modal-feature' && (
                            <div className="flex-col gap-12">
                                <BaseButton
                                    variant="secondary"
                                    className="w-full"
                                    icon={<ListPlus size={16} />}
                                    onClick={() => setActiveModal({ type: 9, isMultiSelect: false })}
                                >
                                    {featureTanimAdi
                                        ? `${t('kampanya_secili_ozellik', 'Seçili Özellik')}: ${featureTanimAdi}`
                                        : t('kampanya_ozellik_tanimi_sec', '1. Aşama: Özellik Tanımı Seç...')}
                                </BaseButton>
                                <BaseInput
                                    type="text"
                                    value={featureDegerText}
                                    placeholder={t('kampanya_ozellik_deger_placeholder', '2. Aşama: Özellik değer(ler)i (örn: 11 kg, 12 kg — virgülle ayırın)')}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                        const val = e.target.value;
                                        setFeatureDegerText(val);
                                        syncFeatureRule(featureTanimId, featureTanimAdi, val);
                                    }}
                                />
                            </div>
                        )}

                        {selectedAlanTanimi?.editorType === 'date' && (
                            <DateInput
                                className="form-input w-full"
                                value={rule.kuralDegeri || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                    const val = e.target.value;
                                    updateRule('kuralDegeri', val);
                                    updateRule('_selectedItems', val ? [{ id: val, name: val }] : []);
                                }}
                            />
                        )}

                        {selectedAlanTanimi?.editorType === 'number' && (
                            <TamsayiInput
                                value={rule.kuralDegeri ? Number(rule.kuralDegeri) : undefined}
                                onChange={(e: any) => {
                                    const val = e.target?.value !== undefined ? String(e.target.value) : String(e || '');
                                    updateRule('kuralDegeri', val);
                                    updateRule('_selectedItems', val ? [{ id: val, name: val }] : []);
                                }}
                                className="w-full"
                            />
                        )}

                        {selectedAlanTanimi?.editorType === 'text' && (
                            <BaseInput
                                type="text"
                                value={rule.kuralDegeri || ''}
                                placeholder={t('Değer giriniz (çoklu değer için virgül ile ayırınız)')}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                    const val = e.target.value;
                                    updateRule('kuralDegeri', val);
                                    const items = val.split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({ id: s, name: s }));
                                    updateRule('_selectedItems', items);
                                }}
                            />
                        )}
                        {selectedAlanTanimi?.editorType === 'modal-product' && (
                            <div className="flex items-center gap-8 mb-8">
                                <div className="flex-1">
                                    <BaseInput
                                        type="text"
                                        value={quickCodeInput}
                                        placeholder={t(
                                            'kampanya_urun_kodu_hizli_ekle_placeholder',
                                            'Ürün / üretici kodu yazın veya virgül/satır ile kopyalayıp yapıştırın...'
                                        )}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuickCodeInput(e.target.value)}
                                        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                            if (e.key === 'Enter' || e.key === ',') {
                                                e.preventDefault();
                                                handleAddQuickCodes(quickCodeInput);
                                            }
                                        }}
                                        onPaste={(e: React.ClipboardEvent<HTMLInputElement>) => {
                                            const pasted = e.clipboardData?.getData('text') || '';
                                            if (/[\s,;\n\r\t]/.test(pasted)) {
                                                e.preventDefault();
                                                handleAddQuickCodes(pasted);
                                            }
                                        }}
                                    />
                                </div>
                                <BaseButton
                                    variant="secondary"
                                    icon={<Plus size={15} />}
                                    disabled={isResolvingCodes || !quickCodeInput.trim()}
                                    onClick={() => handleAddQuickCodes(quickCodeInput)}
                                >
                                    {isResolvingCodes ? t('Ekleniyor...') : t('Ekle')}
                                </BaseButton>
                            </div>
                        )}
                    </div>

                    <div className="relative flex-1 flex flex-col w-full mt-8">
                        {selectedAlanTanimi?.editorType === 'modal-product' ? (
                            <div className="kural-product-chips-panel">
                                {isLoadingItems ? (
                                    <span className="text-13 text-secondary">{t('Yükleniyor...')}</span>
                                ) : selectedValueRows.length === 0 ? (
                                    <span className="text-13 text-secondary">
                                        {t(
                                            'kampanya_urun_chip_bos',
                                            'Henüz ürün veya üretici kodu eklenmedi. Yukarıdan kod yazabilir, yapıştırabilir veya sağ alttaki + ile listeden seçebilirsiniz.'
                                        )}
                                    </span>
                                ) : (
                                    selectedValueRows.map((item: any) => {
                                        const isCarded = item.hasCard !== false && (item.hasCard === true || /^\d+$/.test(String(item.id)));
                                        const primaryCode = item.code || item.ureticiKodu || String(item.id);
                                        const hasDistinctName = Boolean(
                                            item.name &&
                                            String(item.name).trim() !== '' &&
                                            String(item.name).trim().toLocaleLowerCase('tr-TR') !== String(primaryCode).trim().toLocaleLowerCase('tr-TR')
                                        );
                                        return (
                                            <span
                                                key={String(item.id)}
                                                className={`kural-product-chip ${isCarded ? 'is-carded' : 'is-uncarded'}`}
                                                title={
                                                    isCarded
                                                        ? `${primaryCode}${hasDistinctName ? ` — ${item.name}` : ''}`
                                                        : t(
                                                            'kampanya_kartsiz_kod_ipucu',
                                                            'Ürün kartı açılmamış; kampanya üretici kodu üzerinden eşleşecektir.'
                                                        )
                                                }
                                            >
                                                {isCarded ? (
                                                    <PackageCheck size={14} className="text-accent-primary flex-shrink-0" />
                                                ) : (
                                                    <Tag size={14} className="text-warning flex-shrink-0" />
                                                )}
                                                <span className="kural-product-chip-code">{primaryCode}</span>
                                                {hasDistinctName && (
                                                    <span className="kural-product-chip-name">{item.name}</span>
                                                )}
                                                <span className="kural-product-chip-status">
                                                    {isCarded ? t('kampanya_kartli', 'Kartlı') : t('kampanya_kartsiz', 'Kartsız')}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="kural-product-chip-remove"
                                                    onClick={() => handleRemoveSelectedItem(item.id)}
                                                    title={t('Kaldır')}
                                                >
                                                    <X size={12} />
                                                </button>
                                            </span>
                                        );
                                    })
                                )}
                            </div>
                        ) : (
                            <DataTable
                                columns={selectedValueColumns}
                                data={selectedValueRows}
                                loading={isLoadingItems}
                                keyExtractor={(item: any) => String(item.id)}
                                pageSize={50}
                                stickyActionColumn={false}
                                showRowIndex={true}
                                minHeight={260}
                                emptyMessage={t('Henüz değer seçilmedi.')}
                            />
                        )}
                        {(!selectedAlanTanimi ||
                            selectedAlanTanimi.editorType === 'modal-group' ||
                            selectedAlanTanimi.editorType === 'modal-product' ||
                            selectedAlanTanimi.editorType === 'modal-list') && (
                            <EkleFloatCircleButton
                                onClick={handleOpenValueSelector}
                                position="absolute-bottom-right"
                                title={rule.kuralDegeri ? t('Seçimleri Düzenle') : t('Değer Ekle')}
                            />
                        )}
                    </div>
            </div>

            {/* Değer Seçici Modalları */}
            {activeModal?.type === 2 && (
                <UrunGrupSeciciModal
                    isOpen={true}
                    onClose={() => setActiveModal(null)}
                    isMultiSelect={activeModal.isMultiSelect}
                    onSelect={(ids) => {
                        handleSelectItems(ids, 2);
                        setActiveModal(null);
                    }}
                />
            )}
            {activeModal?.type === 9 && (
                <OzellikTanimSeciciModal
                    isOpen={true}
                    onClose={() => setActiveModal(null)}
                    isMultiSelect={false}
                    onSelect={(ids) => {
                        handleSelectItems(ids, 9);
                        setActiveModal(null);
                    }}
                />
            )}
            {activeModal && selectedAlanTanimi?.editorType === 'modal-list' && selectedAlanTanimi.listConfig && (
                <KampanyaKuralDegerSeciciModal
                    isOpen={true}
                    onClose={() => setActiveModal(null)}
                    config={selectedAlanTanimi.listConfig}
                    onSelect={(selectedItems) => {
                        setRule((prev) => ({
                            ...prev,
                            ...mergeRuleSelectedItems(prev, selectedItems)
                        }));
                        setActiveModal(null);
                    }}
                />
            )}
        </BaseCardPage>
    );
};

export default KampanyaKuralFormPage;
