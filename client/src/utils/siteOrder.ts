// Legacy fixed column order required by customer for quantity reports.
// Sites not in this list are pushed to the right, ordered by declaration
// order (i.e. their original order in the data array, which reflects
// creation order in the DB).
export const SITE_DISPLAY_ORDER: string[] = [
    'HÀ LAN - DT830',
    'HÀ LAN - C.TRẠM',
    'HOÀNG LONG',
    'PHÚ ĐỨC 2',
    'Đ.M.SƠN',
    'Đ.M.SƠN - ẤP BẮC',
    'ĐT BẾN LỨC',
    'N.C.HÒA',
    'N.C.THÀNH',
    'PHH - BỜ NGỰA',
    'P.H.HIỆP - R.ĐÀO',
    'TRÀ MINH TẤN',
    'T.V.XUÂN',
    'V.A.HOÀNG',
    'TTA MỸ LỆ',
    'QS PV',
    'THCS PV',
    'TYT PV',
    'TMG PV',
    'TTH PV',
    'UBND PV',
    'B.TÂM - CQT',
    'D150 Cần Đước Agribank',
    'D150 Cần Đước Ngã 5 Tân Lân',
    'D150 Can Giuộc Chợ Trạm',
    'NSCG - Đ.THẠNH 1',
    'B.TÂM - CẦU TB',
    'B.TÂM - Đ.THẠNH 1',
    'B.TÂM - RV',
    'NSCG - RV',
    'NSCG - TT',
    'OCT D150 Đô Thị Bến Lức Long Bình',
    'ĐTBL - CPĐ',
    'MỸ YÊN',
    'PHH - T.TRẠCH',
    'GĐ - B.CHỨA',
    'C.ĐƯỚC - B.CHỨA',
    'NSCG - Đ.THẠNH 2',
    'ĐỒNG TÂM MR',
    'GĐ - BL',
    'GĐ - BC',
    'HUAFU',
    'KCN PHÚC LONG',
    'KCN VĨNH LỘC',
    'KDC THANH YẾN',
    'LS - PV',
    'SAFVIET',
    'THÉP TÂY NAM',
    'THỜI TÂN',
    'KNVT',
    'TÀI BỘT',
    'B.TÂM - Đ.THẠNH 2',
    'B.TÂM - C.TRẠM',
    'C.ĐƯỚC - C.TRẠM',
    'ĐTCG - C.TRẠM D250',
    'D300 Bình Ảnh',
    'C.ĐƯỚC - R.ĐÀO',
    'KCN THANH YẾN',
    'GĐ - LONG KHÊ',
    'PHƯỚC LÝ',
    'TÂN TRỤ',
    'NT - BA',
    'CÂY ĐIỆP',
    'PHÚ ĐỨC 1',
    'H.L.PHÁT',
    'KDC CQT',
    'N.T.NHÀN',
    'P.H.PHÚC',
    'T.T.QUYẾT',
    'T.T.ĐƯỢM',
    'RC',
    'RC - GĐ',
    'NM - GĐ1',
    'NM - GĐ2',
    'ĐTCG - C.TRẠM D600',
    'ĐÊ TRƯỜNG LONG',
    'CCT - GĐ1',
    'CCT - GĐ2',
    'TBII - GĐ1',
    'D400 FORMOSA',
    'MY LOC D200',
    'RACH KIEN D250',
    'Trạm bơm tăng áp Mỹ Lệ',
];

const SITE_ORDER_INDEX = new Map(
    SITE_DISPLAY_ORDER.map((name, index) => [name, index]),
);

export const getSiteOrderIndex = (location: string | undefined): number =>
    location !== undefined && SITE_ORDER_INDEX.has(location)
        ? (SITE_ORDER_INDEX.get(location) as number)
        : Infinity;

export const sortByFixedSiteOrder = <T,>(
    items: T[],
    getLocation: (item: T) => string | undefined,
): T[] =>
    items
        .map((item, originalIndex) => ({ item, originalIndex }))
        .sort((a, b) => {
            const diff =
                getSiteOrderIndex(getLocation(a.item)) -
                getSiteOrderIndex(getLocation(b.item));
            return diff !== 0 ? diff : a.originalIndex - b.originalIndex;
        })
        .map(({ item }) => item);
