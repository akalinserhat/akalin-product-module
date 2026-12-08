/**
 * @file KampanyaKuralDegerSeciciModal.tsx
 * @description
 * Ölçeklenebilir, konfigürasyon tabanlı (config-driven) çoklu değer seçici liste modalı.
 * Ürün kartı "Genel" bölümündeki tüm liste / enum / ürün alanı kaynaklarını
 * BaseSeciciModal üzerinde çoklu seçimli liste sayfası olarak sunar.
 */
import React, { useMemo } from 'react';
import { BaseSeciciModal, type Column } from '@akalin/ui';
import httpClient from '../services/httpClient';
import { useMetadata } from '../context/MetadataContext';
import type { KuralListSourceConfig } from '../utils/kampanyaKuralAlanlari';

export interface KampanyaKuralDegerSeciciModalProps {
    isOpen: boolean;
    onClose: () => void;
    config: KuralListSourceConfig;
    onSelect: (selectedItems: Array<{ id: string | number; name: string }>) => void;
}

const KampanyaKuralDegerSeciciModal: React.FC<KampanyaKuralDegerSeciciModalProps> = ({
    isOpen,
    onClose,
    config,
    onSelect
}) => {
    const { enums } = useMetadata();

    const columns: Column<any>[] = useMemo(
        () =>
            config.columns.map((col) => ({
                id: col.accessor,
                accessor: col.accessor,
                header: col.header,
                width: col.width,
                sortable: true,
                render: col.suffix
                    ? (item: any) => {
                        const v = item?.[col.accessor];
                        return v !== undefined && v !== null && v !== '' ? `${v}${col.suffix}` : '-';
                    }
                    : undefined
            })),
        [config.columns]
    );

    const customFetchData = async ({ page, pageSize, aramaMetni }: { page: number; pageSize: number; aramaMetni: string }) => {
        const search = (aramaMetni || '').trim().toLocaleLowerCase('tr-TR');

        if (config.sourceMode === 'metadata-enum' && config.enumName) {
            const rawList = (enums?.[config.enumName] || []) as Array<{ id?: number | string; value?: number | string; ad?: string; label?: string; name?: string; description?: string }>;
            let mapped = rawList.map((entry, idx) => {
                const idVal = entry.id ?? entry.value ?? idx + 1;
                const labelVal = entry.description || entry.label || entry.ad || entry.name || String(idVal);
                return {
                    id: idVal,
                    label: labelVal
                };
            });
            if (search) {
                mapped = mapped.filter(
                    (row) =>
                        String(row.id).toLocaleLowerCase('tr-TR').includes(search) ||
                        row.label.toLocaleLowerCase('tr-TR').includes(search)
                );
            }
            const start = (page - 1) * pageSize;
            return { data: mapped.slice(start, start + pageSize), totalCount: mapped.length };
        }

        if (config.sourceMode === 'product-distinct' && config.distinctField) {
            const res = await httpClient.get('/api/UrunVeHizmetKartlari', {
                params: {
                    arama: aramaMetni || undefined,
                    sayfa: 1,
                    sayfaBoyutu: 200
                }
            });
            const rawItems: any[] = res.data?.veriler || res.data?.items || res.data?.data || (Array.isArray(res.data) ? res.data : []);
            const seen = new Set<string>();
            const distinctRows: any[] = [];
            for (const row of rawItems) {
                const rawVal = row?.[config.distinctField];
                const strVal = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : '';
                if (!strVal) continue;
                const key = strVal.toLocaleLowerCase('tr-TR');
                if (seen.has(key)) continue;
                seen.add(key);
                distinctRows.push({
                    id: strVal,
                    value: strVal,
                    urunKodu: row.kod || '',
                    urunAdi: row.ad || ''
                });
            }
            const filtered = search
                ? distinctRows.filter(
                    (r) =>
                        r.value.toLocaleLowerCase('tr-TR').includes(search) ||
                        r.urunKodu.toLocaleLowerCase('tr-TR').includes(search) ||
                        r.urunAdi.toLocaleLowerCase('tr-TR').includes(search)
                )
                : distinctRows;
            const start = (page - 1) * pageSize;
            return { data: filtered.slice(start, start + pageSize), totalCount: filtered.length };
        }

        if (config.sourceMode === 'api' && config.endpoint) {
            const res = await httpClient.get(config.endpoint);
            const rawItems: any[] = res.data?.veriler || res.data?.items || res.data?.data || (Array.isArray(res.data) ? res.data : []);
            let mapped = rawItems.map((item) => ({
                ...item,
                id: item.id ?? item.Id
            }));
            if (search) {
                mapped = mapped.filter((row) =>
                    config.columns.some((col) => {
                        const cell = row?.[col.accessor];
                        return cell !== undefined && cell !== null && String(cell).toLocaleLowerCase('tr-TR').includes(search);
                    })
                );
            }
            const start = (page - 1) * pageSize;
            return { data: mapped.slice(start, start + pageSize), totalCount: mapped.length };
        }

        return { data: [], totalCount: 0 };
    };

    return (
        <BaseSeciciModal
            isOpen={isOpen}
            onClose={onClose}
            title={config.title}
            columns={columns}
            customFetchData={customFetchData}
            isMultiSelect={true}
            searchPlaceholder={config.searchPlaceholder}
            emptyMessage={config.emptyMessage}
            onSelect={(selected) => {
                const list = Array.isArray(selected) ? selected : (selected ? [selected] : []);
                const normalized = list.map((item) => ({
                    id: item?.[config.valueField] ?? item?.id,
                    code: item?.kod ?? item?.Kod ?? item?.kodu ?? item?.Kodu ?? undefined,
                    name: String(item?.[config.labelField] ?? item?.ad ?? item?.label ?? item?.value ?? item?.id ?? '')
                }));
                onSelect(normalized);
            }}
        />
    );
};

export default KampanyaKuralDegerSeciciModal;
