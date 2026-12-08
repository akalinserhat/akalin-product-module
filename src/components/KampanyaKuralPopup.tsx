/**
 * @file KampanyaKuralPopup.tsx
 * @description
 * Kampanya Kural Ekleme / Düzenleme Popup bileşeni.
 * Slot bazlı set kuralları (SlotNo, SlotAdi, GrupId VEYA dalı), Farklı Grup Sayısı operatörü,
 * Ürün kartı "Genel" alanları ve iki aşamalı Ürün Özelliği (Özellik Tanımı + Değer) seçimini destekler.
 */
import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import httpClient from '../services/httpClient';
import { KampanyaKuralDto } from '../dtos/KampanyalarDto';
import { ListPlus, Info } from 'lucide-react';
import {
    BaseCard,
    BaseInput,
    BaseButton,
    BaseSwitch,
    UrunGrupSeciciModal,
    TamsayiInput,
    BaseDropdownSecici,
    UrunSeciciModal,
    OzellikTanimSeciciModal
} from '@akalin/ui';
import KampanyaKuralDegerSeciciModal from './KampanyaKuralDegerSeciciModal';
import {
    getKampanyaKuralAlanlari,
    getKampanyaKuralAlaniTanimi,
    resolveKuralSeciliOgeler
} from '../utils/kampanyaKuralAlanlari';

interface RuleRow extends Partial<KampanyaKuralDto> {
    _uid: string;
    _selectedItems?: any[];
}

interface KampanyaKuralPopupProps {
    initialData: RuleRow | null;
    onSuccess: (updatedRule: RuleRow) => void;
    onCancel: () => void;
    setIsSaving: (saving: boolean) => void;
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

const KampanyaKuralPopup: React.FC<KampanyaKuralPopupProps> = ({ initialData, onSuccess, setIsSaving }) => {
    const { t } = useTranslation();

    const [rule, setRule] = useState<RuleRow>({
        _uid: Math.random().toString(36).substring(7),
        kuralAlani: 2,
        kuralOperatoru: 1,
        kuralDegeri: '',
        gerekliMiktar: 1,
        slotNo: 1,
        slotAdi: '',
        grupId: undefined,
        _selectedItems: []
    });

    const [featureTanimId, setFeatureTanimId] = useState<number | undefined>(undefined);
    const [featureTanimAdi, setFeatureTanimAdi] = useState<string>('');
    const [featureDegerText, setFeatureDegerText] = useState<string>('');
    const [isOrBranch, setIsOrBranch] = useState<boolean>(false);

    const [isLoadingItems, setIsLoadingItems] = useState(false);
    const [activeModal, setActiveModal] = useState<{ type: number; isMultiSelect: boolean } | null>(null);

    useEffect(() => {
        if (initialData) {
            setRule({
                ...initialData,
                slotNo: initialData.slotNo && initialData.slotNo > 0 ? initialData.slotNo : 1,
                slotAdi: initialData.slotAdi || ''
            });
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

    const updateRule = (field: keyof RuleRow, value: any) => {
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

        const idArray = selectedItems.map((item) => item.id);
        const kuralDegeri = idArray.join(',');

        const mockItems = selectedItems.map((item) => ({
            id: item.id,
            name: item.ad || item.Ad || item.tanim || item.Tanim || item.adi || item.Adi || `#${item.id}`
        }));

        updateRule('kuralDegeri', kuralDegeri);
        updateRule('_selectedItems', mockItems);
    };

    const kuralAlaniOptions = useMemo(
        () => getKampanyaKuralAlanlari().map((alan) => ({ id: alan.id, label: t(alan.label) })),
        [t]
    );

    const selectedAlanTanimi = useMemo(
        () => getKampanyaKuralAlaniTanimi(rule.kuralAlani),
        [rule.kuralAlani]
    );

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
        setIsSaving(true);
        const preparedRule: RuleRow = {
            ...rule,
            slotNo: Number(rule.slotNo) > 0 ? Number(rule.slotNo) : 1,
            slotAdi: rule.slotAdi?.trim() || undefined,
            grupId: isOrBranch ? (rule.grupId || generateGuid()) : undefined
        };
        setTimeout(() => {
            onSuccess(preparedRule);
            setIsSaving(false);
        }, 100);
    };

    return (
        <form id="base-popup-form" onSubmit={handleSubmit} className="rule-popup-container">
            <BaseCard variant="elevated">
                <div className="flex-col gap-16 p-16">
                    {/* Slot & VEYA (OR) Yapılandırması */}
                    <div className="form-grid">
                        <div>
                            <label className="text-secondary text-12 block mb-6 font-medium">
                                {t('kampanya_slot_no', 'Bileşen / Slot Numarası')}
                            </label>
                            <TamsayiInput
                                value={rule.slotNo || 1}
                                onChange={(e) => updateRule('slotNo', Number(e.target.value) || 1)}
                                className="w-full"
                            />
                        </div>
                        <div>
                            <label className="text-secondary text-12 block mb-6 font-medium">
                                {t('kampanya_slot_adi', 'Slot Adı (Opsiyonel)')}
                            </label>
                            <BaseInput
                                type="text"
                                value={rule.slotAdi || ''}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateRule('slotAdi', e.target.value)}
                                placeholder={t('kampanya_slot_adi_placeholder', 'Örn: Ankastre Fırın, Ankastre Ocak, Davlumbaz')}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <BaseSwitch
                            label={t('kampanya_veya_dali_switch', 'Bu kuralı aynı slot içinde alternatif (VEYA / OR) dalı yap')}
                            checked={isOrBranch}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                setIsOrBranch(checked);
                                updateRule('grupId', checked ? (rule.grupId || generateGuid()) : undefined);
                            }}
                        />
                    </div>

                    <div className="form-grid">
                        <div>
                            <label className="text-secondary text-12 block mb-6 font-medium">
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
                            <label className="text-secondary text-12 block mb-6 font-medium">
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
                        <label className="text-secondary text-12 block mb-6 font-medium">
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
                            <label className="text-secondary text-12 font-medium">
                                {t('Değer Seçimi')}
                            </label>
                            {rule._selectedItems && rule._selectedItems.length > 0 && (
                                <span className="text-12 text-secondary">
                                    {rule._selectedItems.length} {t('Öğe Seçildi')}
                                </span>
                            )}
                        </div>

                        {(!selectedAlanTanimi ||
                            selectedAlanTanimi.editorType === 'modal-group' ||
                            selectedAlanTanimi.editorType === 'modal-product' ||
                            selectedAlanTanimi.editorType === 'modal-list') && (
                            <div className="flex items-center gap-8">
                                <BaseButton
                                    variant="secondary"
                                    className="w-full"
                                    icon={<ListPlus size={16} />}
                                    onClick={() => setActiveModal({
                                        type: Number(rule.kuralAlani) || 2,
                                        isMultiSelect: true
                                    })}
                                >
                                    {rule.kuralDegeri ? t('Seçimleri Düzenle') : t('Değer Seç...')}
                                </BaseButton>
                            </div>
                        )}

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
                            <BaseInput
                                type="date"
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

                    {isLoadingItems && (
                        <div className="rule-selected-items-wrapper">
                            <span className="chip-primary">
                                {t('Yükleniyor...')}
                            </span>
                        </div>
                    )}
                    {!isLoadingItems && rule._selectedItems && rule._selectedItems.length > 0 && (
                        <div className="rule-selected-items-wrapper">
                            {rule._selectedItems.map((item, i) => (
                                <span key={i} className="chip-primary">
                                    {item.name}
                                </span>
                            ))}
                        </div>
                    )}
                    {!isLoadingItems && rule.kuralDegeri && (!rule._selectedItems || rule._selectedItems.length === 0) && (
                        <div className="rule-selected-items-wrapper">
                            <span className="chip-primary">
                                {rule.kuralDegeri.split(',').length} {t('Öğe Seçildi')}
                            </span>
                        </div>
                    )}
                </div>
            </BaseCard>

            {/* Modals */}
            {activeModal?.type === 1 && (
                <UrunSeciciModal
                    isOpen={true}
                    onClose={() => setActiveModal(null)}
                    isMultiSelect={activeModal.isMultiSelect}
                    onSelect={(ids) => {
                        handleSelectItems(ids, 1);
                        setActiveModal(null);
                    }}
                />
            )}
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
                        updateRule('kuralDegeri', selectedItems.map((i) => i.id).join(','));
                        updateRule('_selectedItems', selectedItems);
                        setActiveModal(null);
                    }}
                />
            )}
        </form>
    );
};

export default KampanyaKuralPopup;
