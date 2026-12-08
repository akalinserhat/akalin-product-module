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
import { ListPlus, Info, SlidersHorizontal } from 'lucide-react';
import {
    BaseCardPage,
    BaseInput,
    BaseButton,
    BaseSwitch,
    ChipInput,
    DateInput,
    FieldError,
    TamsayiInput,
    BaseDropdownSecici,
    HarfDonusumu,
    type ChipInputItem
} from '@akalin/ui';
import UrunSeciciList from './UrunSeciciList';
import KampanyaKuralDegerSeciciList from './KampanyaKuralDegerSeciciList';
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
    const isDegerSecimRoute = location.pathname.endsWith('/deger-secim');
    const kuralBasePath = location.pathname.replace(/\/(urun-secim|deger-secim)$/, '');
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

            const needsHasCardResolution =
                Number(initialData.kuralAlani) === 1 &&
                Array.isArray(initialData._selectedItems) &&
                initialData._selectedItems.some((it: any) => it.hasCard === undefined);

            if (initialData.kuralDegeri && (!initialData._selectedItems || initialData._selectedItems.length === 0 || needsHasCardResolution)) {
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

    const handleChipCreate = useCallback(async (tokens: string[]) => {
        if (tokens.length === 0) return;
        if (selectedAlanTanimi?.editorType === 'modal-product') {
            const resolved = await resolveUrunKodlariForKural(tokens);
            setRule((prev) => ({
                ...prev,
                ...mergeRuleSelectedItems(prev, resolved)
            }));
            return;
        }
        if (selectedAlanTanimi?.listConfig?.sourceMode === 'product-distinct') {
            const created = tokens.map((tok) => ({ id: tok, name: tok }));
            setRule((prev) => ({
                ...prev,
                ...mergeRuleSelectedItems(prev, created)
            }));
        }
    }, [mergeRuleSelectedItems, selectedAlanTanimi]);

    const chipItems: ChipInputItem[] = useMemo(() => {
        if (selectedAlanTanimi?.editorType === 'modal-product') {
            return selectedValueRows.map((item: any) => {
                const isCarded = item.hasCard !== false && (item.hasCard === true || /^\d+$/.test(String(item.id)));
                const ureticiKodu = item.ureticiKodu && String(item.ureticiKodu).trim();
                const primaryCode = ureticiKodu || item.code || String(item.id);
                const hasDistinctName = Boolean(
                    item.name &&
                    String(item.name).trim() !== '' &&
                    String(item.name).trim().toLocaleLowerCase('tr-TR') !== String(primaryCode).trim().toLocaleLowerCase('tr-TR')
                );
                return {
                    id: item.id,
                    label: primaryCode,
                    badge: isCarded ? t('kampanya_kartli', 'Kartlı') : t('kampanya_kartsiz', 'Kartsız'),
                    status: 'primary',
                    tooltip: isCarded
                        ? `${primaryCode}${hasDistinctName ? ` — ${item.name}` : ''}`
                        : t('kampanya_kartsiz_kod_ipucu', 'Ürün kartı açılmamış; kampanya üretici kodu üzerinden eşleşecektir.')
                };
            });
        }

        return selectedValueRows.map((item: any) => ({
            id: item.id,
            label: item.name || String(item.id),
            status: 'primary'
        }));
    }, [selectedValueRows, selectedAlanTanimi, t]);

    const handleOpenValueSelector = useCallback(() => {
        const targetType = Number(rule.kuralAlani) || 2;
        try {
            sessionStorage.setItem(kuralDraftKey, JSON.stringify({
                rule,
                featureTanimId,
                featureTanimAdi,
                featureDegerText,
                isOrBranch
            }));
        } catch {}
        if (targetType === 1) {
            navigate(`${kuralBasePath}/urun-secim`, { state: location.state });
            return;
        }
        navigate(`${kuralBasePath}/deger-secim`, { state: location.state });
    }, [rule, kuralDraftKey, featureTanimId, featureTanimAdi, featureDegerText, isOrBranch, navigate, kuralBasePath, location.state]);

    const isChipListEditor =
        !selectedAlanTanimi ||
        selectedAlanTanimi.editorType === 'modal-product' ||
        selectedAlanTanimi.editorType === 'modal-group' ||
        selectedAlanTanimi.editorType === 'modal-list';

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

    if (isDegerSecimRoute && selectedAlanTanimi?.listConfig) {
        const isFeatureSelect = selectedAlanTanimi.editorType === 'modal-feature';
        const preselectedIds = isFeatureSelect
            ? (featureTanimId ? [featureTanimId] : [])
            : selectedValueRows.map((r: any) => r.id);

        const handleDegerSelectionConfirm = (selectedItems: Array<{ id: string | number; name: string; code?: string }>) => {
            if (isFeatureSelect) {
                const first = selectedItems[0];
                if (first) {
                    const idNum = Number(first.id);
                    const vals = featureDegerText.split(',').map((s) => s.trim()).filter(Boolean);
                    const jsonVal = JSON.stringify({
                        ozellikTanimiId: idNum || undefined,
                        degerler: vals
                    });
                    const label = vals.length > 0 ? `${first.name}: ${vals.join(', ')}` : first.name;
                    const updatedRule: KampanyaKuralRow = {
                        ...rule,
                        kuralDegeri: jsonVal,
                        _selectedItems: [{ id: idNum || label, name: label }]
                    };
                    setFeatureTanimId(idNum);
                    setFeatureTanimAdi(first.name);
                    setRule(updatedRule);
                    try {
                        sessionStorage.setItem(kuralDraftKey, JSON.stringify({
                            rule: updatedRule,
                            featureTanimId: idNum,
                            featureTanimAdi: first.name,
                            featureDegerText,
                            isOrBranch
                        }));
                    } catch {}
                }
                navigate(kuralBasePath, { state: location.state });
                return;
            }

            const updatedRule: KampanyaKuralRow = {
                ...rule,
                ...mergeRuleSelectedItems(rule, selectedItems)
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
            navigate(kuralBasePath, { state: location.state });
        };

        return (
            <KampanyaKuralDegerSeciciList
                config={selectedAlanTanimi.listConfig}
                isMultiSelect={!isFeatureSelect}
                selectedIds={preselectedIds}
                onSelect={handleDegerSelectionConfirm}
                onCancel={() => navigate(kuralBasePath, { state: location.state })}
            />
        );
    }

    return (
        <BaseCardPage
            id="kampanyaKuralForm"
            asForm={true}
            title={kampanyaAdi ? `${kampanyaAdi} — ${pageTitle}` : pageTitle}
            subtitle={t('kampanya_sepet_kurali_alt_baslik', 'Sepet koşul alanı, operatör, bileşen slotu ve değer seçimlerini tanımlayın.')}
            icon={<SlidersHorizontal size={20} />}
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
                                    onClick={handleOpenValueSelector}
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
                    </div>

                    {isChipListEditor && (
                        <div className="flex-1 flex flex-col w-full mt-8">
                            <ChipInput
                                items={chipItems}
                                delimiter="space"
                                harfDonusumu={
                                    selectedAlanTanimi?.editorType === 'modal-product' || selectedAlanTanimi?.listConfig?.distinctField === 'ureticiKodu'
                                        ? HarfDonusumu.HepsiBuyuk
                                        : undefined
                                }
                                onChipCreate={handleChipCreate}
                                onChipRemove={(chip) => handleRemoveSelectedItem(chip.id)}
                                showAddButton={true}
                                onAddClick={handleOpenValueSelector}
                                addButtonLabel={t('Ekle')}
                                addButtonTitle={rule.kuralDegeri ? t('Seçimleri Düzenle') : t('Değer Ekle')}
                                minHeight={220}
                                placeholder={
                                    selectedAlanTanimi?.editorType === 'modal-product'
                                        ? t('kampanya_urun_chip_placeholder', 'Ürün / üretici kodu yazıp Space ile ekleyin, liste yapıştırın veya sağ alttaki Ekle ile seçin...')
                                        : selectedAlanTanimi?.listConfig?.sourceMode === 'product-distinct'
                                            ? t('kampanya_metin_chip_placeholder', 'Değer yazıp Space ile ekleyin veya sağ alttaki Ekle ile listeden seçin...')
                                            : t('kampanya_liste_chip_placeholder', 'Sağ alttaki Ekle butonuna tıklayarak listeden çoklu seçim yapın...')
                                }
                            />
                        </div>
                    )}
            </div>
        </BaseCardPage>
    );
};

export default KampanyaKuralFormPage;
