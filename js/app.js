// ==========================================
// 1. LOGIKA NAVIGASI HALAMAN DASHBOARD (TABS)
// ==========================================
function showPage(pageId) {
    document.querySelectorAll('.page-content').forEach(page => {
        page.classList.remove('active');
    });
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });

    const activePage = document.getElementById('page-' + pageId);
    if(activePage) activePage.classList.add('active');

    const activeBtn = document.getElementById('btn-' + pageId);
    if(activeBtn) activeBtn.classList.add('active');

    if (pageId === 'map' && map) {
        setTimeout(() => { map.resize(); }, 200);
    }
}

function toggleMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    if(navLinks) navLinks.classList.toggle('active');
}


// ==========================================
// 2. INISIALISASI MAPLIBRE GL JS
// ==========================================
var map = new maplibregl.Map({
    container: 'map', 
    style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json', 
    center: [112.7508, -7.2504], 
    zoom: 11.5
});

map.addControl(new maplibregl.NavigationControl(), 'top-left');

var dataGeoJSONKecamatan = null;


// ==========================================
// 3. SELESAIKAN LOAD DATA SPASIAL (PAS 7 DATA SESUAI FOLDER)
// ==========================================
map.on('load', () => {

    // --- MENGHUBUNGKAN SOURCE KE 7 FILE GEOJSON ASLI ---
    map.addSource('src-kecamatan', { type: 'geojson', data: 'data/hasil_UHI_SNA.geojson' });
    map.addSource('src-jalan', { type: 'geojson', data: 'data/jalan_SBY.geojson' });
    map.addSource('src-rth', { type: 'geojson', data: 'data/rth_surabaya.geojson' });
    map.addSource('src-buffer', { type: 'geojson', data: 'data/buffer.geojson' }); 
    map.addSource('src-sna-service', { type: 'geojson', data: 'data/service_area.geojson' }); // SNA / Service Area Keterjangkauan Jalan
    map.addSource('src-intersect', { type: 'geojson', data: 'data/intersect_rth_zonastat.geojson' });
    map.addSource('src-titik', { type: 'geojson', data: 'data/point_kecamatan.geojson' });

    // Backup data khusus untuk fitur Search Bar
    fetch('data/hasil_UHI_SNA.geojson')
        .then(res => res.json())
        .then(json => { dataGeoJSONKecamatan = json; })
        .catch(err => console.error("Gagal meload data pencarian:", err));


    // --- SYMBOLOGY & PENATAAN URUTAN LAYER (Bawah ke Atas) ---

    // 1. Layer Poligon Kecamatan (Choropleth UHI)
    map.addLayer({
        'id': 'layer-kecamatan',
        'type': 'fill',
        'source': 'src-kecamatan',
        'layout': { 'visibility': 'visible' },
        'paint': {
            'fill-color': [
                'match', ['get', 'kelas_UHI'],
                'Sangat Tinggi', '#d73027',
                'Tinggi', '#fc8d59',
                'Sedang', '#fee08b',
                'Rendah', '#d9ef8b',
                'Sangat Rendah', '#1a9850',
                '#b0bec5'
            ],
            'fill-opacity': 0.5
        }
    });
    map.addLayer({
        'id': 'layer-kecamatan-line', 'type': 'line', 'source': 'src-kecamatan',
        'paint': { 'line-color': '#ffffff', 'line-width': 1.5 }
    });

    // 2. Layer Jaringan Jalan
    map.addLayer({
        'id': 'layer-jalan', 'type': 'line', 'source': 'src-jalan',
        'layout': { 'visibility': 'visible' },
        'paint': { 'line-color': '#555555', 'line-width': 0.6, 'line-opacity': 0.4 }
    });

    // 3. Layer RTH 1 Surabaya (Eksisting)
    map.addLayer({
        'id': 'layer-rth', 'type': 'fill', 'source': 'src-rth',
        'layout': { 'visibility': 'visible' },
        'paint': { 'fill-color': '#4caf50', 'fill-opacity': 0.2}
    });

    // 4. Layer Buffer Keterjangkauan
    map.addLayer({
        'id': 'layer-buffer', 'type': 'fill', 'source': 'src-buffer',
        'layout': { 'visibility': 'visible' },
        'paint': { 'fill-color': '#f8ff73', 'fill-opacity': 0.3}
    });

    // 5. Layer SNA / Service Area Keterjangkauan Jalan (Penting: Tampilkan sebagai Garis, Bukan Poligon)
map.addLayer({
    'id': 'layer-sna-service', 
    'type': 'line', // Penting: Ubah 'fill' jadi 'line'
    'source': 'src-sna-service',
    'layout': { 
        'visibility': 'visible',
        'line-join': 'round',
        'line-cap': 'round'
    },
    'paint': { 
        'line-color': '#ff9800', // Warna Jingga
        'line-width': 1,         // Tambahkan ketebalan garis
        'line-opacity': 0.6
    }
});

    // 6. Layer Intersect RTH dengan Zonal
    map.addLayer({
        'id': 'layer-intersect', 'type': 'fill', 'source': 'src-intersect',
        'layout': { 'visibility': 'visible' },
        'paint': { 'fill-color': '#e91e63', 'fill-opacity': 0.5 }
    });

    // 7. Layer Titik Kecamatan SBY (Paling Atas)
    map.addLayer({
        'id': 'layer-titik', 'type': 'circle', 'source': 'src-titik',
        'layout': { 'visibility': 'visible' },
        'paint': { 'circle-radius': 5, 'circle-color': '#d32f2f', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 }
    });


    // --- KONTROL POP-UP INTERAKTIF KECAMATAN ---
    map.on('click', 'layer-kecamatan', (e) => {
        let p = e.features[0].properties;
        let namaKec   = p.K || p.NAMOBJ || "N/A";
        let luasKec   = p.LUAS_KM ? parseFloat(p.LUAS_KM).toFixed(1) : "-";
        let lst       = p.men_LST_ZS ? parseFloat(p.men_LST_ZS).toFixed(1) : "-";
        let gabungan  = p._mean ? parseFloat(p._mean).toFixed(1) : "-"; 
        let kelasUHI  = p.kelas_UHI || "-";
        let luasSNA   = p.Statistics ? parseFloat(p.Statistics).toFixed(1) : "0.0";

        let warnaTeksUHI = kelasUHI === 'Sangat Tinggi' ? '#d73027' : kelasUHI === 'Tinggi' ? '#fc8d59' : '#1a9850';

        new maplibregl.Popup()
            .setLngLat(e.lngLat)
            .setHTML(`
                <div style="padding: 15px; font-family: 'Plus Jakarta Sans', sans-serif; color: #2c3e50; min-width: 220px; box-sizing: border-box;">
        <div style="font-weight: bold; font-size: 15px; margin-bottom: 8px; border-bottom: 2px solid #e67e22; padding-bottom: 5px; color: #2c3e50;">
            Kecamatan ${namaKec}
        </div>
        
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr style="height: 24px;"><td style="color: #2c3e50; padding-right: 5px;"><b>Kelas UHI</b></td><td style="color: #2c3e50;">: <span style="color:${warnaTeksUHI}; font-weight:bold;">${kelasUHI}</span></td></tr>
            <tr style="height: 24px;"><td style="color: #2c3e50; padding-right: 5px;">Rata-rata LST</td><td style="color: #2c3e50;">: ${lst} °C</td></tr>
            <tr style="height: 24px;"><td style="color: #2c3e50; padding-right: 5px;">Rata-rata Gabungan</td><td style="color: #2c3e50;">: ${gabungan}</td></tr>
            <tr style="height: 24px;"><td style="color: #2c3e50; padding-right: 5px;">Luas Wilayah</td><td style="color: #2c3e50;">: ${luasKec} km²</td></tr>
            <tr style="background: #e8f5e9; height: 26px;"><td style="color: #2c3e50; padding: 2px 5px 2px 5px;"><b>Keterjangkauan RTH</b></td><td style="color: #2e7d32; padding: 2px 0 2px 0;">: <b>${luasSNA} Ha</b></td></tr>
        </table>
    </div>
            `)
            .addTo(map);
    });

    map.on('mouseenter', 'layer-kecamatan', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'layer-kecamatan', () => { map.getCanvas().style.cursor = ''; });


    // ========================================================
    // SUNTIK KOTAK MENU LAYER & LEGENDA (PAS 7 DATA KONTROL)
    // ========================================================
// ========================================================
// A. MENU LAYER KONTROL & DROPDOWN OTOMATIS (MENDETEKSI DATA ASLI)
// ========================================================
var overlayMenu = document.createElement('div');
overlayMenu.className = 'map-overlay';
overlayMenu.style.cssText = "position: absolute; top: 20px; left: 70px; padding: 15px; background: #2b221a; color: #ffffff; border-radius: 10px; box-shadow: 0 4px 15px rgba(0,0,0,0.3); width: 260px; font-family: sans-serif; border: 1px solid #4a3e33; z-index: 1000;";

overlayMenu.innerHTML = `
    <h3 style="margin-top: 0; margin-bottom: 12px; color: #e6ccb2; font-size: 16px; border-bottom: 1px solid #4a3e33; padding-bottom: 8px; font-family: sans-serif;">Opsi Layer Peta</h3>
    <div style="margin-bottom: 12px;">
        <label style="color: #e6ccb2; font-size: 12px; font-family: sans-serif; display: block; margin-bottom: 5px;">Pilih Kecamatan:</label>
        <select id="pilih-kecamatan" style="width: 100%; padding: 6px; background: #4a3e33; color: #ffffff; border: 1px solid #5c4d3f; border-radius: 5px; font-size: 13px; cursor: pointer;">
            <option value="">-- Pilih Wilayah --</option>
        </select>
    </div>
    <hr style="border: 0; border-top: 1px solid #4a3e33; margin-bottom: 12px;">
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-uhi" checked style="cursor:pointer;"> 1. Analisis UHI (Kecamatan)</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-jalan" checked style="cursor:pointer;"> 2. Jaringan Jalan</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-rth" checked style="cursor:pointer;"> 3. RTH Surabaya (Eksisting)</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-buffer" checked style="cursor:pointer;"> 4. Buffer Keterjangkauan</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-sna" checked style="cursor:pointer;"> 5. SNA / Service Area</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-intersect" checked style="cursor:pointer;"> 6. Intersect RTH dengan Zonal</div>
    <div style="margin-bottom: 8px; display: flex; align-items: center; gap: 8px; color: #f5ebe0; font-family: sans-serif; font-size: 13px;"><input type="checkbox" id="check-kecamatan" checked style="cursor:pointer;"> 7. Titik Kecamatan SBY</div>
`;
document.getElementById('map').appendChild(overlayMenu);

// ========================================================
// B. KOTAK LEGENDA UHI WARNA-WARNI
// ========================================================
var legendBox = document.createElement('div');
legendBox.className = 'legend';
legendBox.style.cssText = "position: absolute; bottom: 30px; right: 15px; padding: 12px; line-height: 20px; color: #333; background: #ffffff; border-radius: 5px; box-shadow: 0 2px 10px rgba(0,0,0,0.2); font-family: sans-serif; font-size: 12px; z-index: 1000;";

legendBox.innerHTML = `
    <h4 style="margin: 0 0 8px; font-size: 13px; color: #333;">Tingkat UHI</h4>
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;"><i style="width: 16px; height: 16px; background: #d94f30; display: inline-block; border-radius: 3px;"></i> Sangat Tinggi</div>
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;"><i style="width: 16px; height: 16px; background: #f28d4f; display: inline-block; border-radius: 3px;"></i> Tinggi</div>
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;"><i style="width: 16px; height: 16px; background: #f7db70; display: inline-block; border-radius: 3px;"></i> Sedang</div>
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;"><i style="width: 16px; height: 16px; background: #a1db58; display: inline-block; border-radius: 3px;"></i> Rendah</div>
    <div style="display: flex; align-items: center; gap: 8px;"><i style="width: 16px; height: 16px; background: #1a9850; display: inline-block; border-radius: 3px;"></i> Sangat Rendah</div>
`;
document.getElementById('map').appendChild(legendBox);

// ========================================================
// C. LOGIKA EVENT LISTENER ON/OFF CHECKBOX LAYER PETA
// ========================================================
function linkCheckboxToLayer(checkboxId, layerId) {
    let cb = document.getElementById(checkboxId);
    if (cb) {
        cb.addEventListener('change', (e) => {
            let visibility = e.target.checked ? 'visible' : 'none';
            map.setLayoutProperty(layerId, 'visibility', visibility);
            if (layerId === 'layer-kecamatan') {
                map.setLayoutProperty('layer-kecamatan-line', 'visibility', visibility);
            }
        });
    }
}

linkCheckboxToLayer('check-uhi', 'layer-kecamatan');
linkCheckboxToLayer('check-jalan', 'layer-jalan');
linkCheckboxToLayer('check-rth', 'layer-rth');
linkCheckboxToLayer('check-buffer', 'layer-buffer');
linkCheckboxToLayer('check-sna', 'layer-sna-service');
linkCheckboxToLayer('check-intersect', 'layer-intersect');
linkCheckboxToLayer('check-kecamatan', 'layer-titik');

// ========================================================
// D. OTOMATISASI DAFTAR KECAMATAN & LOGIKA FLY TO PRESISI
// ========================================================
// 1. Membaca file GeoJSON asli untuk membuat isi dropdown secara otomatis
fetch('data/point_kecamatan.geojson')
    .then(response => response.json())
    .then(geojsonData => {
        let selectDropdown = document.getElementById('pilih-kecamatan');
        let daftarNama = [];

        // Ambil semua nama dari kolom NAMOBJ di tabel atributmu
        geojsonData.features.forEach(f => {
            let namaKec = f.properties.NAMOBJ;
            if (namaKec && !daftarNama.includes(namaKec)) {
                daftarNama.push(namaKec);
            }
        });

        // Urutkan nama kecamatan berdasarkan abjad (A-Z) agar rapi
        daftarNama.sort();

        // Masukkan nama kecamatan tersebut ke dalam opsi select dropdown HTML
        daftarNama.forEach(nama => {
            let opt = document.createElement('option');
            opt.value = nama.toLowerCase().replace(/\s+/g, ''); // Mengubah jadi "karangpilang"
            opt.textContent = "Kecamatan " + nama;
            selectDropdown.appendChild(opt);
        });

        // 2. Event listener ketika kecamatan dipilih di dropdown
        selectDropdown.addEventListener('change', (e) => {
            let wilayahDipilih = e.target.value;
            if (!wilayahDipilih) return;

            // Cari fitur yang cocok berdasarkan nama kolom NAMOBJ
            let targetFeature = geojsonData.features.find(f => {
                let namaKecData = f.properties.NAMOBJ || "";
                return namaKecData.toLowerCase().replace(/\s+/g, '') === wilayahDipilih;
            });

            // Terbangkan peta ke lokasi koordinat asli data point kecamatan tersebut
            if (targetFeature && targetFeature.geometry && targetFeature.geometry.coordinates) {
                let koordinatAsli = targetFeature.geometry.coordinates;
                map.flyTo({
                    center: koordinatAsli, 
                    zoom: 13.8, // Nilai perbesaran proporsional, tidak terlalu dekat
                    essential: true,
                    speed: 1.2,
                    curve: 1.4
                });
            }
        });
    })
    .catch(err => console.error("Gagal memuat data point_kecamatan.geojson:", err));

// Penutup utama fungsi map.on('load')
});

// ========================================================
// E. FUNGSI AKSESIBILITAS SEARCH BAR PETA MANUAL ASLI
// ========================================================
function cariKecamatan() {
    let inputVal = document.getElementById('input-cari-kec').value.trim().toLowerCase();
    if (!inputVal) return;
}