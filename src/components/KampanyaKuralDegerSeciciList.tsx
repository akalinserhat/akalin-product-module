/**
 * @file KampanyaKuralDegerSeciciList.tsx
 * @description
 * BaseSelectionList temel sınıfından türetilmiş, tam sayfa kampanya kural değeri seçim ekranı.
 * Ürün kartı "Genel" bölümündeki tüm liste / grup / özellik / enum / ürün alanı kaynaklarını
 * deklaratif KuralListSourceConfig üzerinden DataTable ile çoklu (veya özellik tanımında tekli) seçtirir.
 */
import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseSelectionList, type Column, type FetchDataArgs } from '@akalin/ui';
import httpClient from '../services/httpClient';
import { useMetadata } from '../context/MetadataContext';
import type { KuralListSourceConfig } from '../utils/kampanyaKuralAlanlari';

export interface KampanyaKuralDegerSeciciListProps {
    config: KuralListSourceConfig;
    isMultiSelect?: boolean;
    selectedIds?: (string | number)[];
    onSelect: (selectedItems: Array<{ id: string | number; name: string; code?: string }>) => void;
    onCancel: () => void;
}

const buildTreeFromFlat = (items: any[], parentField: string): any[] => {
    const map = new Map<string, any>();
    const roots: any[] = [];

    for (const item of items) {
        map.set(String(item.id), { ...item, children: [] });
    }

    for (const node of map.values()) {
        const rawParent = node[parentField] ?? node[parentField.charAt(0).toUpperCase() + parentField.slice(1)];
        const parentKey = rawParent !== undefined && rawParent !== null && rawParent !== '' && Number(rawParent) > 0
            ? String(rawParent)
            : null;
        if (parentKey && parentKey !== String(node.id) && map.has(parentKey)) {
            map.get(parentKey).children.push(node);
        } else {
            roots.push(node);
        }
    }

    return roots;
};

const filterTreeNodes = (nodes: any[], search: string, columns: Array<{ accessor: string }>): any[] => {
    const result: any[] = [];
    for (const node of nodes) {
        const selfMatches = columns.some((col) => {
            const cell = node?.[col.accessor];
            return cell !== undefined && cell !== null && String(cell).toLocaleLowerCase('tr-TR').includes(search);
        });
        const filteredChildren = Array.isArray(node.children) && node.children.length > 0
            ? filterTreeNodes(node.children, search, columns)
            : [];
        if (selfMatches || filteredChildren.length > 0) {
            result.push({
                ...node,
                children: selfMatches ? node.children : filteredChildren
            });
        }
    }
    return result;
};

const KampanyaKuralDegerSeciciList: React.FC<KampanyaKuralDegerSeciciListProps> = ({
    config,
    isMultiSelect = true,
    selectedIds = [],
    onSelect,
    onCancel
}) => {
    const { t } = useTranslation();
    const { enums } = useMetadata();

    const columns: Column<any>[] = useMemo(
        () =>
            config.columns.map((col) => ({
                id: col.accessor,
                accessor: col.accessor,
                header: t(col.header),
                width: col.width,
                sortable: true,
                render: col.suffix
                    ? (item: any) => {
                        const v = item?.[col.accessor];
                        return v !== undefined && v !== null && v !== '' ? `${v}${col.suffix}` : '-';
                    }
                    : undefined
            })),
        [config.columns, t]
    );

    const fetchData = useCallback(
        async ({ page, pageSize, aramaData }: FetchDataArgs) => {
            const rawSearch = typeof aramaData === 'string'
                ? aramaData
                : (aramaData?.aramaMetni || aramaData?.search || aramaData?.q || '');
            const search = String(rawSearch || '').trim().toLocaleLowerCase('tr-TR');

            if (config.sourceMode === 'metadata-enum' && config.enumName) {
                const rawList = (enums?.[config.enumName] || []) as Array<{
                    id?: number | string;
                    value?: number | string;
                    ad?: string;
                    label?: string;
                    name?: string;
                    description?: string;
                }>;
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
                        arama: rawSearch || undefined,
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
                    id: item.id ?? item.Id,
                    kod: item.kod ?? item.Kod ?? '',
                    ad: item.ad ?? item.Ad ?? item.tanim ?? item.Tanim ?? item.adi ?? item.Adi ?? ''
                }));

                if (config.treeMode) {
                    const treeRoots = buildTreeFromFlat(mapped, config.treeMode.parentField);
                    const finalTree = search ? filterTreeNodes(treeRoots, search, config.columns) : treeRoots;
                    return { data: finalTree, totalCount: finalTree.length };
                }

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
        },
        [config, enums]
    );

    const handleConfirmSelection = useCallback(
        (selected: any) => {
            const list = Array.isArray(selected) ? selected : (selected ? [selected] : []);
            const normalized = list.map((item) => ({
                id: item?.[config.valueField] ?? item?.id,
                code: item?.kod || item?.Kod || undefined,
                name: String(item?.[config.labelField] ?? item?.ad ?? item?.label ?? item?.value ?? item?.id ?? '')
            }));
            onSelect(normalized);
        },
        [config.valueField, config.labelField, onSelect]
    );

    return (
        <BaseSelectionList
            title={t(config.title)}
            pageTitle={t(config.title)}
            subtitle={t('kampanya_deger_secim_alt_baslik', 'Kural için kullanılacak kayıtları seçin. Çoklu seçim için Ctrl / Cmd tuşunu kullanabilirsiniz.')}
            columns={columns}
            fetchData={fetchData}
            keyExtractor={(item: any) => String(item.id)}
            isMultiSelect={isMultiSelect}
            selectedIds={selectedIds}
            syncWithGlobalSearch={true}
            emptyMessage={t(config.emptyMessage)}
            onSelect={handleConfirmSelection}
            onMultiSelect={handleConfirmSelection}
            onCancel={onCancel}
            pageSize={config.treeMode ? 500 : 50}
            dataTableProps={
                config.treeMode
                    ? {
                        enableTreeView: true,
                        childrenField: 'children',
                        treeColumnId: config.treeMode.treeColumnId,
                        defaultExpandAll: config.treeMode.defaultExpandAll ?? true
                    }
                    : undefined
            }
        />
    );
};

export default KampanyaKuralDegerSeciciList;
