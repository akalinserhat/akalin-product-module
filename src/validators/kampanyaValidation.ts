/**
 * Webakus - Ürün Yönetimi / Kampanya Formu Doğrulama Kuralları (kampanyaValidation.ts)
 *
 * Başlıca Görevleri:
 * - Kampanya ve kural tanımları için alan kontrollerini ve hata mesajlarını saf (pure) fonksiyon olarak yönetmek
 * - İndirim, koşullu hediye, oransal/sabit/fiyat-farkı hakediş ve cari katılım koşullarını doğrulamak
 */

export interface KampanyaValidationOptions {
    isIndirimActive?: boolean;
    isHakedisActive?: boolean;
    t?: (key: string) => string;
}

export const validateKampanya = (
    localKampanya: any,
    isIndirimActive: boolean = true,
    isHakedisActive: boolean = false,
    t: any = (k: string, d?: string) => d || k
): Record<string, string> => {
    const newErrors: Record<string, string> = {};

    if (!localKampanya?.kodu?.trim()) {
        newErrors.kodu = t('Kampanya kodu zorunludur.');
    }

    if (!localKampanya?.adi?.trim()) {
        newErrors.adi = t('Kampanya adı zorunludur.');
    }

    if (!isIndirimActive && !isHakedisActive) {
        newErrors.indirimHakedis = t('İndirim veya Hakedişten en az birini aktif etmelisiniz.');
    }

    if (isIndirimActive) {
        const indirimTuru = Number(localKampanya?.indirimTuru);
        if (!indirimTuru) {
            newErrors.indirimTuru = t('İndirim türü seçmelisiniz.');
        } else if (indirimTuru === 1 || indirimTuru === 2) {
            if (!localKampanya?.aksiyonDegeri || Number(localKampanya.aksiyonDegeri) <= 0) {
                newErrors.aksiyonDegeri = t('İndirim değeri girmelisiniz.');
            }
        } else if (indirimTuru === 3) {
            if (!localKampanya?.hediyeUrunVeHizmetKartiId) {
                newErrors.hediyeUrunVeHizmetKartiId = t('kampanya_hediye_urun_zorunlu', 'Hediye ürün seçmelisiniz.');
            }
        } else if (indirimTuru === 5) {
            const hasAday = Boolean(localKampanya?.hediyeAdayUrunKodlariJson?.trim() || localKampanya?.hediyeUrunVeHizmetKartiId);
            const hasAlt = Number(localKampanya?.aksiyonDegeri || 0) > 0;
            if (!hasAday && !hasAlt) {
                newErrors.aksiyonDegeri = t('kampanya_kosullu_hediye_zorunlu', 'Hediye aday model kodu veya alternatif indirim tutarı girmelisiniz.');
            }
        }
        // indirimTuru === 6 (Bilgilendirme / Garanti Promosyonu) tutar gerektirmez
    }

    if (isHakedisActive) {
        const hakedisTuru = Number(localKampanya?.hakedisTuru);
        if (!hakedisTuru) {
            newErrors.hakedisTuru = t('Hakediş türü seçmelisiniz.');
        } else if (hakedisTuru === 3) {
            if (!localKampanya?.fiyatFarkiBelgesiId) {
                newErrors.fiyatFarkiBelgesiId = t('Fiyat farkı belgesi seçmelisiniz.');
            }
        } else if (hakedisTuru === 1) {
            const oran = Number(localKampanya?.firmaHakEdisOrani || 0);
            if (!oran || oran <= 0 || oran > 100) {
                newErrors.firmaHakEdisOrani = t('kampanya_hakedis_orani_hata', 'Hakediş oranı %1 ile %100 arasında olmalıdır.');
            }
        } else {
            if (!localKampanya?.firmaHakEdisTutari || Number(localKampanya.firmaHakEdisTutari) <= 0) {
                newErrors.firmaHakEdisTutari = t('Hakediş tutarı/oranı girmelisiniz.');
            }
        }
    }

    // Cari Katılım Koşulları Validasyonu
    if (!localKampanya?.cariKatilimZamanAraligi) {
        newErrors.cariKatilimZamanAraligi = t('Yararlanma periyodu seçmelisiniz.');
    } else if (localKampanya.cariKatilimZamanAraligi === 6) {
        if (!localKampanya?.cariKatilimPeriyotSuresiGun || Number(localKampanya.cariKatilimPeriyotSuresiGun) <= 0) {
            newErrors.cariKatilimPeriyotSuresiGun = t("Periyot süresi 0'dan büyük olmalıdır.");
        }
    }

    if (!localKampanya?.cariKatilimSiniriTuru) {
        newErrors.cariKatilimSiniriTuru = t('Katılım sınırı seçmelisiniz.');
    } else if (localKampanya.cariKatilimSiniriTuru === 2) {
        if (!localKampanya?.cariKatilimSayisi || Number(localKampanya.cariKatilimSayisi) <= 0) {
            newErrors.cariKatilimSayisi = t("Katılım sayısı 0'dan büyük olmalıdır.");
        }
    }

    // Birleşim & Öncelik Validasyonları
    if (localKampanya?.birlesmeKurali === 5) {
        if (!localKampanya?.birlestirilebilirKampanyaIdleri || localKampanya.birlestirilebilirKampanyaIdleri.length === 0) {
            newErrors.birlestirilebilirKampanyaIdleri = t('auto_whitelist_en_az_bir_secim', 'Yalnızca seçilenlerle birleştirilebilir kuralı için en az bir kampanya seçmelisiniz.');
        }
    }
    if (localKampanya?.birlesmeKurali === 6) {
        if (!localKampanya?.birlestirilemezKampanyaIdleri || localKampanya.birlestirilemezKampanyaIdleri.length === 0) {
            newErrors.birlestirilemezKampanyaIdleri = t('auto_blacklist_en_az_bir_secim', 'Seçilenler hariç birleştirilebilir kuralı için hariç tutulacak en az bir kampanya seçmelisiniz.');
        }
    }
    if (localKampanya?.maksimumToplamIskontoOrani !== undefined && localKampanya.maksimumToplamIskontoOrani !== '' && (Number(localKampanya.maksimumToplamIskontoOrani) < 0 || Number(localKampanya.maksimumToplamIskontoOrani) > 100)) {
        newErrors.maksimumToplamIskontoOrani = t('auto_maksimum_iskonto_hata', 'Maksimum iskonto tavanı %0 ile %100 arasında olmalıdır.');
    }

    return newErrors;
};

export const validateKampanyaBelgesiForm = (
    formData: { adi?: string; baslangicTarihi?: string; bitisTarihi?: string },
    t: any = (k: string, d?: string) => d || k
): Record<string, string> => {
    const newErrors: Record<string, string> = {};

    if (!formData?.adi?.trim()) {
        newErrors.adi = t('Zorunlu Alan');
    }
    if (!formData?.baslangicTarihi) {
        newErrors.baslangicTarihi = t('Zorunlu Alan');
    }
    if (!formData?.bitisTarihi) {
        newErrors.bitisTarihi = t('Zorunlu Alan');
    }

    return newErrors;
};

export const validateKampanyaGrup = (
    grupData: { ad?: string; kod?: string },
    t: any = (k: string, d?: string) => d || k
): Record<string, string> => {
    const newErrors: Record<string, string> = {};
    const ad = (grupData?.ad || '').trim();
    const kod = (grupData?.kod || '').trim();

    if (!ad) {
        newErrors.ad = t('kampanya_grup_adi_zorunlu', 'Grup adı zorunludur.');
    } else if (ad.length > 150) {
        newErrors.ad = t('kampanya_grup_adi_uzunluk', 'Grup adı en fazla 150 karakter olabilir.');
    }

    if (kod.length > 50) {
        newErrors.kod = t('kampanya_grup_kodu_uzunluk', 'Grup kodu en fazla 50 karakter olabilir.');
    }

    return newErrors;
};
