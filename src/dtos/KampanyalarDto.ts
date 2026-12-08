export interface KampanyaKuralDto {
    id: number;
    kuralAlani: number;
    kuralAlaniAdi: string;
    kuralOperatoru: number;
    kuralOperatoruAdi: string;
    kuralDegeri: string;
    gerekliMiktar: number;
    grupId?: string;
    slotNo?: number;
    slotAdi?: string;
}

export interface BshFiyatFarkiKampanyaGrubuDto {
    kampanyaIsmi: string;
    satirSayisi: number;
    hakedisSonTarihi?: string;
    hakedisYontemi?: number;
}

export interface KampanyaDto {
    id?: number;
    kampanyaBelgesiId: number;
    kodu: string;
    adi: string;
    hakedisSonTarihi?: string;
    baslangicTarihi?: string;
    bitisTarihi?: string;
    hakedisYontemi?: number;
    aktivasyonTuru?: number;
    aktivasyonAciklamasi?: string;
    ayniFaturaZorunluMu?: boolean;
    ayrilmisKalemTuketirMi?: boolean;
    toplamAdetSiniri?: number;
    birlesmeKurali: number;
    oncelik?: number;
    cakismaStratejisi?: number;
    cakismaStratejisiAdi?: string;
    matrahTuru?: number;
    matrahTuruAdi?: string;
    maksimumToplamIskontoOrani?: number;
    kampanyaGrupId?: number;
    kampanyaGrupAdi?: string;
    kampanyaGrupSilindiMi?: boolean;
    birlestirilebilirKampanyaIdleri?: number[];
    birlestirilemezKampanyaIdleri?: number[];
    aksiyonTipi: number;
    aksiyonTipiAdi: string;
    aksiyonDegeri?: number;
    kdvDahilMi?: boolean;
    hediyeUrunVeHizmetKartiId?: number;
    hediyeUrunVeHizmetAdi?: string;
    hediyeAdayUrunKodlariJson?: string;
    hediyeKargoSorumlusu?: number;
    firmaHakEdisOrani?: number;
    firmaHakEdisTutari?: number;
    firmaHakEdisKdvDahilMi?: boolean;
    indirimTuru?: number;
    hakedisTuru?: number;
    fiyatFarkiBelgesiId?: number;
    fiyatFarkiBelgeNo?: string;
    fiyatFarkiKampanyaIsmi?: string;
    cariKatilimSiniriTuru?: number;
    cariKatilimZamanAraligi?: number;
    cariKatilimPeriyotSuresiGun?: number;
    cariKatilimSayisi?: number;
    kurallar: KampanyaKuralDto[];
}

export interface KampanyaGrupDto {
    id: number;
    kod: string;
    ad: string;
    grupTuru: number;
    grupTuruAdi: string;
    ayniGruptanSadeceBiriMi: boolean;
    kampanyaSayisi: number;
}

export interface KampanyaSecimItemDto {
    id: number;
    kodu: string;
    adi: string;
    belgeNo?: string;
    grupAdi?: string;
}

export interface KampanyaBelgesiDto {
    id: number;
    belgeNo: string;
    adi: string;
    baslangicTarihi: string;
    bitisTarihi: string;
    hakedisSonTarihi?: string;
    aktifMi?: boolean;
    silindiMi?: boolean;
    arsivlendiMi?: boolean;
    kampanyalar: KampanyaDto[];
}

export interface KampanyaKuralCreateDto {
    kuralAlani: number;
    kuralOperatoru: number;
    kuralDegeri: string;
    gerekliMiktar: number;
    grupId?: string;
    slotNo?: number;
    slotAdi?: string;
}

export interface KampanyaCreateDto {
    id?: number;
    kodu: string;
    adi: string;
    hakedisSonTarihi?: string;
    baslangicTarihi?: string;
    bitisTarihi?: string;
    hakedisYontemi?: number;
    aktivasyonTuru?: number;
    aktivasyonAciklamasi?: string;
    ayniFaturaZorunluMu?: boolean;
    ayrilmisKalemTuketirMi?: boolean;
    toplamAdetSiniri?: number;
    birlesmeKurali: number;
    oncelik?: number;
    cakismaStratejisi?: number;
    matrahTuru?: number;
    maksimumToplamIskontoOrani?: number;
    kampanyaGrupId?: number;
    birlestirilebilirKampanyaIdleri?: number[];
    birlestirilemezKampanyaIdleri?: number[];
    aksiyonTipi: number;
    aksiyonDegeri?: number;
    kdvDahilMi?: boolean;
    hediyeUrunVeHizmetKartiId?: number;
    hediyeAdayUrunKodlariJson?: string;
    hediyeKargoSorumlusu?: number;
    firmaHakEdisOrani?: number;
    firmaHakEdisTutari?: number;
    firmaHakEdisKdvDahilMi?: boolean;
    fiyatFarkiBelgesiId?: number;
    fiyatFarkiKampanyaIsmi?: string;
    cariKatilimSiniriTuru?: number;
    cariKatilimZamanAraligi?: number;
    cariKatilimPeriyotSuresiGun?: number;
    cariKatilimSayisi?: number;
    kurallar: KampanyaKuralCreateDto[];
}

export interface KampanyaBelgesiCreateDto {
    belgeNo: string;
    adi: string;
    baslangicTarihi: string;
    bitisTarihi: string;
    hakedisSonTarihi?: string;
    aktifMi: boolean;
    kampanyalar: KampanyaCreateDto[];
}

export interface KampanyaBelgesiUpdateDto extends KampanyaBelgesiCreateDto {
    id: number;
}

export interface SiparisKampanyaKalemAnalizDto {
    urunVeHizmetKartiId: number;
    miktar: number;
    listeFiyati: number;
    kdvHaricFiyat: number;
    kdvOrani: number;
}

export interface SiparisKampanyaAnalizRequestDto {
    cariId?: number;
    tarih?: string;
    kalemler: SiparisKampanyaKalemAnalizDto[];
    manuelAktifKampanyaIdleri?: number[];
    kuponKodu?: string;
}

export interface KampanyaKuralDurumuDto {
    kuralId: number;
    kuralAlani: number;
    kuralAlaniAdi: string;
    kuralOperatoru: number;
    kuralOperatoruAdi: string;
    kuralDegeri: string;
    gerekliMiktar: number;
    mevcutMiktar: number;
    saglandiMi: boolean;
    aciklama: string;
    eksikAksiyon?: string;
    slotNo?: number;
    slotAdi?: string;
}

export interface KampanyaDegerlendirmeSonucuDto {
    kampanyaId: number;
    kampanyaKodu: string;
    kampanyaAdi: string;
    belgeAdi: string;
    baslangicTarihi: string;
    bitisTarihi: string;
    aksiyonTipi: number;
    aksiyonTipiAdi: string;
    aksiyonDegeri?: number;
    kdvDahilMi?: boolean;
    hediyeUrunVeHizmetKartiId?: number;
    hediyeUrunVeHizmetAdi?: string;
    firmaHakEdisOrani?: number;
    firmaHakEdisTutari?: number;
    firmaHakEdisKdvDahilMi?: boolean;
    cariKatilimSiniriTuru?: number;
    cariKatilimZamanAraligi?: number;
    cariKatilimPeriyotSuresiGun?: number;
    cariKatilimSayisi?: number;
    cariKullanimSayisi: number;
    cariKalanHakSayisi?: number;
    uygulanabilirMi: boolean;
    kazanilanIndirimTutari: number;
    kazanilanIndirimOrani: number;
    kuralDurumlari: KampanyaKuralDurumuDto[];
    saglanamayanNedenler: string[];
    nasilYararlanilirOnerileri: string[];
    ilerlemeYuzdesi: number;
    kazanilanFirmaHakEdisKdvHaric?: number;
    kazanilanFirmaHakEdisKdvDahil?: number;
    fiyatFarkiBelgesiId?: number;
    fiyatFarkiKampanyaIsmi?: string;
    hakedisSonTarihi?: string;
    hakedisYontemi?: number;
    aktivasyonTuru?: number;
    aktivasyonAciklamasi?: string;
    aktivasyonBekliyorMu?: boolean;
    hediyeKargoSorumlusu?: number;
    secilenHediyeUrunKartiId?: number;
    secilenHediyeUrunAdi?: string;
    ayniFaturaZorunluMu?: boolean;
    ayrilmisKalemTuketirMi?: boolean;
    kapsananUrunKartiIdleri?: number[];
    onerilenKombinasyondaMi?: boolean;
}

export interface SiparisKampanyaAnalizSonucuDto {
    uygulanabilirKampanyalar: KampanyaDegerlendirmeSonucuDto[];
    uygulanamayanKampanyalar: KampanyaDegerlendirmeSonucuDto[];
    toplamAktifKampanyaSayisi: number;
    sepetTutari: number;
    opsiyonelProgramKampanyalari?: KampanyaDegerlendirmeSonucuDto[];
    onerilenToplamMusteriIndirimi?: number;
    onerilenToplamFirmaHakEdisKdvHaric?: number;
    onerilenToplamFirmaHakEdisKdvDahil?: number;
    onerilenKampanyaIdleri?: number[];
}
