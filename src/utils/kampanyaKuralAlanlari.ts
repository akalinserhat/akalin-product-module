/**
 * Kampanya Kural Alanları Yardımcı Modülü (kampanyaKuralAlanlari.ts)
 *
 * Ürün kartının "Genel" sekmesindeki alanları (`UrunStrategy.getFields('genel')`)
 * dinamik olarak okuyarak kampanya kural alanları listesini ve her alanın
 * değer seçici türünü / liste kaynağını tek merkezden (deklaratif registry) üretir.
 */
import UrunStrategy from '../components/urunVeHizmetStrategies/UrunStrategy';

export type KuralDegerEditorType =
    | 'modal-group'
    | 'modal-product'
    | 'modal-feature'
    | 'modal-list'
    | 'date'
    | 'number'
    | 'text';

export interface KuralListColumnSpec {
    accessor: string;
    header: string;
    width?: string;
    suffix?: string;
}

export interface KuralListSourceConfig {
    sourceMode: 'api' | 'metadata-enum' | 'product-distinct';
    title: string;
    searchPlaceholder: string;
    emptyMessage: string;
    endpoint?: string;
    enumName?: string;
    distinctField?: 'ureticiKodu' | 'barkod' | 'ad';
    valueField: string;
    labelField: string;
    columns: KuralListColumnSpec[];
    treeMode?: {
        parentField: string;
        treeColumnId: string;
        defaultExpandAll?: boolean;
    };
}

export interface KampanyaKuralAlaniTanimi {
    id: number;
    fieldId: string;
    label: string;
    editorType: KuralDegerEditorType;
    basePath?: string;
    listConfig?: KuralListSourceConfig;
}

interface FieldMappingMeta {
    id: number;
    editorType: KuralDegerEditorType;
    basePath?: string;
    labelOverride?: string;
    listConfig?: KuralListSourceConfig;
}

const URUN_GENEL_FIELD_META: Record<string, FieldMappingMeta> = {
    urunVeHizmetGrubuId: {
        id: 2,
        editorType: 'modal-group',
        basePath: '/api/UrunVeHizmetGruplari',
        listConfig: {
            sourceMode: 'api',
            endpoint: '/api/UrunVeHizmetGruplari',
            title: 'Ürün Grubu Seçimi',
            searchPlaceholder: 'Grup kodu veya adı ara...',
            emptyMessage: 'Ürün grubu bulunamadı.',
            valueField: 'id',
            labelField: 'ad',
            columns: [
                { accessor: 'ad', header: 'Ürün Grubu Adı' },
                { accessor: 'kod', header: 'Grup Kodu', width: '140px' }
            ],
            treeMode: {
                parentField: 'ustGrupId',
                treeColumnId: 'ad',
                defaultExpandAll: true
            }
        }
    },
    kod: {
        id: 1,
        editorType: 'modal-product',
        basePath: '/api/UrunVeHizmetKartlari',
        labelOverride: 'Ürün Kodu / Açıklama'
    },
    kdvGrubuId: {
        id: 4,
        editorType: 'modal-list',
        basePath: '/api/KdvGruplari',
        listConfig: {
            sourceMode: 'api',
            endpoint: '/api/KdvGruplari',
            title: 'KDV Grubu Seçimi',
            searchPlaceholder: 'KDV adı veya oranı ara...',
            emptyMessage: 'KDV grubu bulunamadı.',
            valueField: 'id',
            labelField: 'ad',
            columns: [
                { accessor: 'kod', header: 'Kod', width: '120px' },
                { accessor: 'ad', header: 'KDV Grubu Adı' },
                { accessor: 'oran', header: 'Oran', width: '100px', suffix: '%' }
            ]
        }
    },
    markaId: {
        id: 8,
        editorType: 'modal-list',
        basePath: '/api/Markalar',
        listConfig: {
            sourceMode: 'api',
            endpoint: '/api/Markalar',
            title: 'Marka Seçimi',
            searchPlaceholder: 'Marka adı veya kodu ara...',
            emptyMessage: 'Marka bulunamadı.',
            valueField: 'id',
            labelField: 'ad',
            columns: [
                { accessor: 'kod', header: 'Kod', width: '140px' },
                { accessor: 'ad', header: 'Marka Adı' }
            ]
        }
    },
    urunVeHizmetTuru: {
        id: 10,
        editorType: 'modal-list',
        listConfig: {
            sourceMode: 'metadata-enum',
            enumName: 'UrunVeHizmetTuru',
            title: 'Ürün / Hizmet Türü Seçimi',
            searchPlaceholder: 'Tür adı ara...',
            emptyMessage: 'Kayıt bulunamadı.',
            valueField: 'id',
            labelField: 'label',
            columns: [
                { accessor: 'id', header: 'Kod', width: '90px' },
                { accessor: 'label', header: 'Ürün / Hizmet Türü' }
            ]
        }
    },
    ureticiKodu: {
        id: 11,
        editorType: 'modal-list',
        listConfig: {
            sourceMode: 'product-distinct',
            distinctField: 'ureticiKodu',
            title: 'Üretici Kodu Seçimi',
            searchPlaceholder: 'Üretici kodu veya ürün adı ara...',
            emptyMessage: 'Üretici kodu tanımlı ürün bulunamadı.',
            valueField: 'value',
            labelField: 'value',
            columns: [
                { accessor: 'value', header: 'Üretici Kodu', width: '180px' },
                { accessor: 'urunKodu', header: 'Ürün Kodu', width: '140px' },
                { accessor: 'urunAdi', header: 'Ürün Adı' }
            ]
        }
    },
    barkod: {
        id: 12,
        editorType: 'modal-list',
        listConfig: {
            sourceMode: 'product-distinct',
            distinctField: 'barkod',
            title: 'Ana Barkod Seçimi',
            searchPlaceholder: 'Barkod veya ürün adı ara...',
            emptyMessage: 'Barkod tanımlı ürün bulunamadı.',
            valueField: 'value',
            labelField: 'value',
            columns: [
                { accessor: 'value', header: 'Barkod', width: '180px' },
                { accessor: 'urunKodu', header: 'Ürün Kodu', width: '140px' },
                { accessor: 'urunAdi', header: 'Ürün Adı' }
            ]
        }
    },
    ad: {
        id: 13,
        editorType: 'modal-list',
        labelOverride: 'Ürün Adı',
        listConfig: {
            sourceMode: 'product-distinct',
            distinctField: 'ad',
            title: 'Ürün Adı Seçimi',
            searchPlaceholder: 'Ürün adı ara...',
            emptyMessage: 'Ürün bulunamadı.',
            valueField: 'value',
            labelField: 'value',
            columns: [
                { accessor: 'urunKodu', header: 'Ürün Kodu', width: '140px' },
                { accessor: 'value', header: 'Ürün Adı' }
            ]
        }
    },
    aciklama: { id: 14, editorType: 'text' },
    birimId: {
        id: 15,
        editorType: 'modal-list',
        basePath: '/api/Birimler',
        listConfig: {
            sourceMode: 'api',
            endpoint: '/api/Birimler',
            title: 'Birim Türü Seçimi',
            searchPlaceholder: 'Birim adı veya sembolü ara...',
            emptyMessage: 'Birim bulunamadı.',
            valueField: 'id',
            labelField: 'ad',
            columns: [
                { accessor: 'ad', header: 'Birim Adı' },
                { accessor: 'kisaAd', header: 'Kısa Ad', width: '110px' },
                { accessor: 'tipAdi', header: 'Tip', width: '140px' }
            ]
        }
    },
    stokTakipTuru: {
        id: 16,
        editorType: 'modal-list',
        listConfig: {
            sourceMode: 'metadata-enum',
            enumName: 'StokTakipTuru',
            title: 'Stok Takip Yönetimi Seçimi',
            searchPlaceholder: 'Yöntem adı ara...',
            emptyMessage: 'Kayıt bulunamadı.',
            valueField: 'id',
            labelField: 'label',
            columns: [
                { accessor: 'id', header: 'Kod', width: '90px' },
                { accessor: 'label', header: 'Stok Takip Yönetimi' }
            ]
        }
    },
    tedarikDurumu: {
        id: 17,
        editorType: 'modal-list',
        listConfig: {
            sourceMode: 'metadata-enum',
            enumName: 'TedarikDurumu',
            title: 'Tedarik Durumu Seçimi',
            searchPlaceholder: 'Durum adı ara...',
            emptyMessage: 'Kayıt bulunamadı.',
            valueField: 'id',
            labelField: 'label',
            columns: [
                { accessor: 'id', header: 'Kod', width: '90px' },
                { accessor: 'label', header: 'Tedarik Durumu' }
            ]
        }
    },
    tarih: { id: 18, editorType: 'date' },
    seriNoUzunlugu: { id: 19, editorType: 'number' },
    seriNoOneki: { id: 20, editorType: 'text' },
};

const URUN_OZELLIGI_TANIMI: KampanyaKuralAlaniTanimi = {
    id: 9,
    fieldId: 'ozellikler',
    label: 'Ürün Özelliği',
    editorType: 'modal-feature',
    basePath: '/api/OzellikTanimlari',
    listConfig: {
        sourceMode: 'api',
        endpoint: '/api/OzellikTanimlari',
        title: 'Ürün Özelliği Seçimi',
        searchPlaceholder: 'Özellik adı ara...',
        emptyMessage: 'Özellik tanımı bulunamadı.',
        valueField: 'id',
        labelField: 'ad',
        columns: [
            { accessor: 'kod', header: 'Kod', width: '140px' },
            { accessor: 'ad', header: 'Özellik Adı' }
        ]
    }
};

/**
 * Ürün kartının "Genel" bölümündeki tüm alanları stratejiden okuyarak
 * kampanya kural alanı tanımlarını dinamik olarak üretir.
 */
export function getKampanyaKuralAlanlari(): KampanyaKuralAlaniTanimi[] {
    const strategy = new UrunStrategy(true, false);
    const genelFields = strategy.getFields('genel') as Array<{ id?: string; name?: string; label?: string }>;

    const result: KampanyaKuralAlaniTanimi[] = [];
    const seenIds = new Set<number>();

    for (const field of genelFields) {
        const key = field.id || field.name || '';
        const meta = URUN_GENEL_FIELD_META[key];
        if (!meta || seenIds.has(meta.id)) continue;

        seenIds.add(meta.id);
        const cleanLabel = (meta.labelOverride || field.label || key).replace(/\s*\*$/, '').trim();
        result.push({
            id: meta.id,
            fieldId: key,
            label: cleanLabel,
            editorType: meta.editorType,
            basePath: meta.basePath,
            listConfig: meta.listConfig,
        });
    }

    if (!seenIds.has(URUN_OZELLIGI_TANIMI.id)) {
        result.push(URUN_OZELLIGI_TANIMI);
    }

    return result;
}

/**
 * Verilen kural alanı ID'sine ait tanımı döner.
 */
export function getKampanyaKuralAlaniTanimi(kuralAlaniId?: number | string): KampanyaKuralAlaniTanimi | undefined {
    const id = Number(kuralAlaniId);
    return getKampanyaKuralAlanlari().find((a) => a.id === id);
}

export interface ResolvedKuralOge {
    id: string | number;
    name: string;
    code?: string;
    ureticiKodu?: string;
    aciklama?: string;
    hasCard?: boolean;
}

/**
 * Verilen ürün/üretici kodu listesini API üzerinden kontrol ederek kartı olanları ve olmayanları ayırır.
 */
export async function resolveUrunKodlariForKural(tokens: string[]): Promise<ResolvedKuralOge[]> {
    const cleanTokens = tokens.map((v) => v.trim()).filter(Boolean);
    if (cleanTokens.length === 0) return [];
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');

    return Promise.all(
        cleanTokens.map(async (val) => {
            if (/^\d+$/.test(val)) {
                try {
                    const res = await fetch(`/api/UrunVeHizmetKartlari/${val}`, {
                        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                    });
                    if (res.ok) {
                        const item = await res.json();
                        return {
                            id: val,
                            code: item.kod || item.Kod || undefined,
                            ureticiKodu: item.ureticiKodu || item.UreticiKodu || undefined,
                            name: item.ad || item.Ad || `#${val}`,
                            aciklama: item.aciklama || item.Aciklama || undefined,
                            hasCard: true
                        };
                    }
                } catch {}
                return { id: val, code: val, name: `#${val}`, hasCard: false };
            }

            try {
                const res = await fetch(`/api/UrunVeHizmetKartlari?arama=${encodeURIComponent(val)}&sayfaBoyutu=10`, {
                    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                });
                if (res.ok) {
                    const json = await res.json();
                    const list: any[] = json?.data || json?.items || json?.veriler || (Array.isArray(json) ? json : []);
                    const lowerVal = val.toLocaleLowerCase('tr-TR');
                    const matched = list.find((item) => {
                        const kod = String(item.kod || item.Kod || '').trim().toLocaleLowerCase('tr-TR');
                        const uretici = String(item.ureticiKodu || item.UreticiKodu || '').trim().toLocaleLowerCase('tr-TR');
                        const barkod = String(item.barkod || item.Barkod || '').trim().toLocaleLowerCase('tr-TR');
                        return kod === lowerVal || uretici === lowerVal || barkod === lowerVal;
                    });
                    if (matched) {
                        return {
                            id: val,
                            code: matched.kod || matched.Kod || val,
                            ureticiKodu: matched.ureticiKodu || matched.UreticiKodu || val,
                            name: matched.ad || matched.Ad || val,
                            aciklama: matched.aciklama || matched.Aciklama || undefined,
                            hasCard: true
                        };
                    }
                }
            } catch {}

            return {
                id: val,
                code: val,
                ureticiKodu: val,
                name: val,
                hasCard: false
            };
        })
    );
}

/**
 * Seçili kural değerini (virgülle ayrılmış ID veya metinler) ilgili API kaynağından çözer.
 */
export async function resolveKuralSeciliOgeler(
    kuralAlani: number | string | undefined,
    kuralDegeri: string
): Promise<ResolvedKuralOge[]> {
    const trimmed = (kuralDegeri || '').trim();
    if (!trimmed) return [];

    const token = localStorage.getItem('token') || sessionStorage.getItem('token');

    // Ürün Özelliği (id = 9) yapısal JSON formatı
    if (Number(kuralAlani) === 9 && trimmed.startsWith('{')) {
        try {
            const parsed = JSON.parse(trimmed);
            const tanimId = parsed.ozellikTanimiId;
            const degerler: string[] = Array.isArray(parsed.degerler)
                ? parsed.degerler.filter(Boolean)
                : (parsed.deger ? [String(parsed.deger)] : []);
            let tanimAdi = tanimId ? `Özellik #${tanimId}` : 'Özellik';
            if (tanimId) {
                try {
                    const res = await fetch(`/api/OzellikTanimlari/${tanimId}`, {
                        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                    });
                    if (res.ok) {
                        const item = await res.json();
                        tanimAdi = item.ad || item.Ad || item.tanim || item.Tanim || tanimAdi;
                    }
                } catch {}
            }
            const label = degerler.length > 0 ? `${tanimAdi}: ${degerler.join(', ')}` : tanimAdi;
            return [{ id: tanimId || label, name: label }];
        } catch {}
    }

    const tokens = trimmed
        .split(',')
        .map((v) => v.trim())
        .filter((v) => v.length > 0);

    if (tokens.length === 0) return [];

    if (Number(kuralAlani) === 1) {
        return resolveUrunKodlariForKural(tokens);
    }

    const tanim = getKampanyaKuralAlaniTanimi(kuralAlani);
    const basePath = tanim?.basePath;

    return Promise.all(
        tokens.map(async (val) => {
            if (!/^\d+$/.test(val)) {
                return { id: val, name: val };
            }

            if (basePath) {
                try {
                    const res = await fetch(`${basePath}/${val}`, {
                        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                    });
                    if (res.ok) {
                        const item = await res.json();
                        return {
                            id: val,
                            code: item.kod || item.Kod || item.kodu || item.Kodu || undefined,
                            ureticiKodu: item.ureticiKodu || item.UreticiKodu || undefined,
                            name: item.ad || item.Ad || item.tanim || item.Tanim || item.adi || item.Adi || `#${val}`,
                            aciklama: item.aciklama || item.Aciklama || undefined,
                            hasCard: true
                        };
                    }
                } catch {}
            }

            return { id: val, name: `#${val}`, hasCard: false };
        })
    );
}
