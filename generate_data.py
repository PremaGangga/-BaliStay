"""Data sintetis, seed tetap. Margin bulanan mengikuti contoh visual BaliStay."""

import calendar
import random
from datetime import date
from db import copy_rows

REGIONS = [
    "Badung",
    "Gianyar",
    "Denpasar",
    "Tabanan",
    "Buleleng",
    "Karangasem",
    "Klungkung",
    "Jembrana",
    "Bangli",
]
MONTHLY = [
    3100,
    2800,
    3400,
    3600,
    3200,
    4100,
    4900,
    4300,
    3700,
    3900,
    3500,
    5100,
]  # juta
COUNTRIES = {
    "Indonesia": [439, 488, 594, 499, 514, 659, 837, 762, 534, 520, 612, 842],
    "Australia": [339, 255, 358, 369, 313, 487, 582, 407, 342, 392, 411, 545],
    "Jepang": [186, 182, 202, 205, 210, 276, 311, 273, 229, 243, 221, 312],
    "Inggris": [134, 115, 146, 124, 147, 185, 184, 172, 160, 159, 159, 215],
    "Tiongkok": [224, 199, 224, 232, 240, 309, 343, 308, 223, 235, 258, 355],
}


def allocate(total, weights):
    """Bagi bilangan bulat tanpa selisih akibat pembulatan per kelompok."""
    parts, acc = [], 0
    denom = sum(weights)
    for weight in weights:
        prev = acc
        acc += weight
        parts.append(round(total * acc / denom) - round(total * prev / denom))
    return parts


def hotels():
    names = [
        "Hotel Sari",
        "Vila Nusa",
        "Hotel Puri",
        "Resor Lembayung",
        "Vila Cendana",
        "Hotel Taman",
    ]
    data = [
        (i + 1, n, "Badung", s, rate * 1000)
        for i, (n, s, rate) in enumerate(
            zip(names, [4, 5, 3, 5, 3, 4], [750, 1250, 550, 1500, 650, 850])
        )
    ]
    for region, count in zip(REGIONS[1:], [12, 10, 8, 7, 6, 5, 3, 3]):
        for j in range(count):
            name = [
                "Vila Tirta",
                "Hotel Aruna",
                "Vila Ayu",
                "Hotel Segara",
                "Wisma Asri",
                "Resor Surya",
                "Hotel Senja",
                "Pondok Alam",
                "Vila Bulan",
                "Hotel Pagi",
                "Hotel Nusa",
                "Vila Langit",
            ][j]
            star = [4, 3, 5, 2, 1, 4, 3, 2, 5, 4, 3, 2][j]
            if region == "Gianyar" and j == 9:
                star = 3
            data.append(
                (
                    len(data) + 1,
                    f"{name} {region}",
                    region,
                    star,
                    (180 + star * 165) * 1000,
                )
            )
    return data


def seed(conn):
    rng = random.Random(5005)
    lodging = hotels()
    copy_rows(
        conn,
        "akomodasi (id_akomodasi,nama,kabupaten,kelas_bintang,tarif)",
        lodging,
    )
    guests, pools = [], {}
    first = [
        "Ayu Budi Made Wayan Putu Gita Bagas Kadek Ratih Dewa",
        "Lucas Isla Noah Amelia Jack Mia Oliver Ella Harry Ruby",
        "Yuki Ken Aoi Ren Sora Hana Haru Riko Kaito Yui",
        "Oliver George Olivia James William Sophie Charlie Emily Henry Ava",
        "Mei Wei Lin Yi Kai Yan Jun Min Jie Bo",
    ]
    last = [
        "Pratama Sari Putra Lestari Kusuma Yasa Saputra Dewi",
        "Smith Reed Wilson Jones Brown Harris Lee Hall",
        "Tanaka Ito Sato Mori Yamada Suzuki Watanabe Kato",
        "Smith Taylor Walker Green Hill Clarke King Evans",
        "Wang Chen Zhang Wu Yang Zhou Huang Sun",
    ]
    for index, country in enumerate(COUNTRIES):
        ids = []
        for i in range([2920, 1920, 1140, 760, 1260][index]):
            uid = len(guests) + 1
            name = (
                rng.choice(first[index].split()) + " " + rng.choice(last[index].split())
            )
            guests.append((uid, name, country))
            ids.append(uid)
        pool = ids + rng.choices(ids, k=sum(COUNTRIES[country]) - len(ids))
        rng.shuffle(pool)
        pools[country] = pool
    # Pertukaran menjaga kecocokan negara dan seluruh 8.000 ID pada reservasi.
    yp = next(i for i, g in enumerate(guests) if g[2] == "Jepang")
    guests[yp] = (yp + 1, guests[0][1], guests[0][2])
    guests[0] = (1, "Yuki Tanaka", "Jepang")
    for k, pool in pools.items():
        pools[k] = [yp + 1 if x == 1 else 1 if x == yp + 1 else x for x in pool]
    copy_rows(conn, "tamu", guests)
    nights = [1] * 3000 + [2] * 6000 + [3] * 5000 + [4] * 3000 + [5] * 3000
    rng.shuffle(nights)
    bookings = []
    # Target tahunan dan Juli per kabupaten. Semua nilai uang dalam rupiah utuh.
    annual = [18240, 10700, 7100, 4900, 2900, 700, 480, 320, 260]
    july = [1960, 1120, 750, 510, 345, 85, 60, 40, 30]
    remaining = [(a - b) * 1000 for a, b in zip(annual, july)]
    for m, amount in enumerate(MONTHLY, 1):
        ids = []
        for k, counts in COUNTRIES.items():
            ids.extend(pools[k].pop() for _ in range(counts[m - 1]))
        rng.shuffle(ids)
        if m == 7:
            values = [v * 1000 for v in july]
            counts = [820, 525, 390, 225, 174, 48, 34, 24, 17]
        else:
            values = allocate(amount * 1000, remaining)
            remaining = [a - b for a, b in zip(remaining, values)]
            counts = allocate(len(ids), values)
        for region, count, rev in zip(REGIONS, counts, values):
            choices = [x for x in lodging if x[2] == region]
            groups = [(choices, count, rev)]
            if region == "Badung" and m == 7:
                groups = [
                    ([x], n, v * 1000)
                    for x, n, v in zip(
                        choices,
                        [192, 143, 161, 125, 110, 89],
                        [490, 415, 360, 295, 240, 160],
                    )
                ]
            elif m == 7:
                # Target slice bintang 4 untuk sampel Juli. Sisanya kelas 1, 2, 3, 5.
                j = REGIONS.index(region) - 1
                four_count = [125, 86, 58, 40, 12, 8, 6, 4][j]
                four_rev = [310, 215, 131, 95, 28, 19, 13, 9][j] * 1000
                groups = [
                    ([h for h in choices if h[3] == 4], four_count, four_rev),
                    (
                        [h for h in choices if h[3] != 4],
                        count - four_count,
                        rev - four_rev,
                    ),
                ]
            for options, n, budget in groups:
                lodgings = rng.choices(options, k=n)
                stays = [nights.pop() for _ in range(n)]
                payments = allocate(
                    budget,
                    [
                        s * a[4] * rng.uniform(0.82, 1.18)
                        for s, a in zip(stays, lodgings)
                    ],
                )
                for hotel, stay, pay in zip(lodgings, stays, payments):
                    checkin = date(
                        2025, m, rng.randint(1, calendar.monthrange(2025, m)[1])
                    )
                    bookings.append((ids.pop(), hotel[0], checkin, stay, pay * 1000))
        assert not ids
    bookings.sort(key=lambda v: v[2])
    assert len(bookings) == 20000 and sum(v[3] for v in bookings) == 57000
    assert (
        len(set(v[0] for v in bookings)) == 8000
        and sum(v[4] for v in bookings) == 45600000000
    )
    copy_rows(
        conn,
        "reservasi (id_tamu,id_akomodasi,tanggal_checkin,jumlah_malam,total_bayar)",
        bookings,
    )
