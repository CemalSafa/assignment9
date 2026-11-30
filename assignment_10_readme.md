# Assignment 10 — Reading List with MongoDB, Mongoose & Docker Compose

Bu proje, **Web Programming - Fall 2026** dersi kapsamındaki **Assignment 10** ödevi için geliştirilmiş **Node.js (ES Modules) + Express 5 + Mongoose + MongoDB** backend ve **React + Vite** frontend uygulamasıdır.

> **Veritabanı Çalıştırma Notu:** Veritabanı yerel ortamda **Docker Compose** (`mongo:8`, `127.0.0.1:27017:27017`, named volume) ile çalıştırılır. *(Docker kullanılmıyorsa ve bunun yerine ücretsiz MongoDB Atlas kümesi tercih edildiyse, yalnızca yerel `.env` içindeki `MONGODB_URI` güncellenir; şifre içeren bağlantı dizeleri depoya eklenmez ve `compose.yaml` depoda tutulur.)*

---

## Kurulum ve Çalıştırma

### 1. Veritabanını Başlatma (Docker Compose)

Depo kök dizininde MongoDB servisini arka planda başlatın:

```bash
docker compose up -d
```

Logları incelemek için:

```bash
docker compose logs -f
```

### 2. Backend (Sunucu ve Seed) Kurulumu

`server/` dizinine geçip bağımlılıkları yükleyin, `.env.example` dosyasından `.env` oluşturun ve veritabanını örnek verilerle doldurun:

```bash
cd server
npm install
cp .env.example .env
npm run seed
```

Sunucuyu başlatmak için:

```bash
npm start
```

Geliştirme modunda (`node --watch` ile) çalıştırmak için:

```bash
npm run dev
```

### 3. Frontend (React + Vite) Kurulumu

Yeni bir terminalde `client/` dizinine geçip bağımlılıkları yükleyin, `.env.example` dosyasından `.env` oluşturun ve geliştirme sunucusunu başlatın:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

---

## Ortam Değişkenleri

`node_modules` ve `.env` dosyaları `.gitignore` ile hariç tutulur ve depoya gönderilmez.

### Server (`server/.env.example`)

```env
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/readinglist
```

### Client (`client/.env.example`)

```env
VITE_API_URL=http://localhost:3000/api
```

---

## Dosya Organizasyonu

```text
assignment10/
├── compose.yaml
├── server/
│   ├── models/
│   │   ├── Book.js
│   │   └── Author.js
│   ├── server.js
│   ├── seed.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── client/
│   ├── src/
│   │   ├── api/
│   │   │   ├── books.js
│   │   │   └── authors.js
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── .gitignore
└── README.md
```

---

## Sıralama ve Sayfalama Notları (`GET /api/books`)

* **`rating` ile sıralama (`sort=rating`):** *(Kendi uygulamanızdaki `rating` sıralama davranışını ve puansız (`null`) kitapların `asc` / `desc` sıralamada nerede göründüğünü ve bunun nedenini buraya yazın — örneğin `null` değerlerin sayısal karşılaştırma/MongoDB sıralamasındaki davranışı veya `rating: null` filtresi/sıralamasıyla nasıl ele alındığı.)*
* **Sayfalama ve `X-Total-Count`:** Filtrelenmiş toplam eşleşen kayıt sayısı `X-Total-Count` başlığında dönerken gövde sayfadaki kitap dizisini döndürür; sayfa sorgusu ve sayım (`countDocuments`) `Promise.all` ile paralel çalıştırılır.

---

## 7. Testing Evidence (`curl --include` ve `mongosh`)

Aşağıdaki alanlara gerçek ortamda çalıştırdığınız komutların tam çıktılarını yapıştırın. En az 12 `curl --include` isteği tüm zorunlu senaryoları kapsamalıdır.

### A. `curl --include` İstekleri (En az 12 İstek)

#### 1. `200` — En az iki query parametresi bir arada + `X-Total-Count` başlığı
```bash
curl --include "http://localhost:3000/api/books?genre=fiction&sort=title&order=asc&page=1&limit=5"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 2. `200` — Tek kitap + `populate` edilmiş `author`
```bash
curl --include "http://localhost:3000/api/books/<BOOK_ID>"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 3. `201` — Yeni kitap oluşturma + `Location` başlığı
```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"New Test Book","author":"<AUTHOR_ID>","year":2024,"genre":"science","tags":["Test","Demo"]}'
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 4. `400` — Geçersiz body + `details` dizisi
```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"","year":999}'
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 5. `400` — `read: false` olan kitaba `rating` gönderme
```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"Unread Rated Book","author":"<AUTHOR_ID>","year":2022,"read":false,"rating":4}'
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 6. `400` — Hatalı biçimde (`malformed`) `id`
```bash
curl --include "http://localhost:3000/api/books/not-a-valid-objectid"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 7. `404` — Geçerli biçimde (`well-formed`) ama veritabanında olmayan `id`
```bash
curl --include "http://localhost:3000/api/books/65f1a2b3c4d5e6f7a8b9c0d1"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 8. `400` — Var olmayan `author` id ile kitap oluşturma/güncelleme
```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"Ghost Author Book","author":"65f1a2b3c4d5e6f7a8b9c0d1","year":2023}'
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 9. `409` — Mükerrer (`duplicate`) kitap oluşturma
```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"<EXISTING_TITLE>","author":"<AUTHOR_ID>","year":2020}'
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 10. `409` — Kitabı bulunan yazarı silmeye çalışma
```bash
curl --include -X DELETE "http://localhost:3000/api/authors/<AUTHOR_WITH_BOOKS_ID>"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 11. `204` — Kitap silme
```bash
curl --include -X DELETE "http://localhost:3000/api/books/<BOOK_ID>"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 12. `404` — Aynı silme isteğini tekrarlama
```bash
curl --include -X DELETE "http://localhost:3000/api/books/<BOOK_ID>"
```
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```

#### 13. `200` — Değişiklik öncesi ve sonrası `GET /api/stats`
```bash
curl --include "http://localhost:3000/api/stats"
# (Burada bir POST/PATCH/DELETE işlemi yapın)
curl --include "http://localhost:3000/api/stats"
```
```text
[DEĞİŞİKLİK ÖNCESİ ÇIKTIYI BURAYA YAPIŞTIRIN]

[DEĞİŞİKLİK SONRASI ÇIKTIYI BURAYA YAPIŞTIRIN]
```

### B. `mongosh` Komutları (Konteyner İçinde)

#### 1. `db.books.findOne()`
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```
*Açıklama:* Book belgesinde `author` alanının veritabanında `ObjectId` referansı olarak nasıl saklandığını ve `tags` dizisinin yapısını buraya kısaca yazın.

#### 2. `db.authors.findOne()`
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```
*Açıklama:* Author belgesindeki alanları ve zaman damgalarını buraya kısaca yazın.

#### 3. `db.books.getIndexes()`
```text
[ÇIKTIYI BURAYA YAPIŞTIRIN]
```
*Açıklama:* Oluşturulan benzersiz (`unique`) indeksi ve varsa ek indeksleri burada gösterin.

---

## 8. README: Reasoning Questions

*(Not: Aşağıdaki taslakları kendi deney sonuçlarınıza ve kodunuza göre 2–4 cümle olacak şekilde gözden geçirip kendi ifadelerinizle tamamlayın.)*

### 1. Persistence (Deney)
Sunucuyu yeniden başlatmak verileri silmez çünkü kayıtlar uygulama belleğinde değil MongoDB'de tutulur. `docker compose down` ve ardından `docker compose up -d` çalıştırıldığında konteyner yeniden oluşturulsa da `compose.yaml` içindeki named volume verileri koruduğu için veriler geri gelir. Ancak `docker compose down -v` komutu named volume'u da sildiğinden sonraki `docker compose up -d` adımında veritabanı boş başlar.

### 2. `unique` (Deney)
Aynı kitabı ikinci kez oluşturmaya çalıştığımda MongoDB `MongoServerError` (veya `MongoBulkWriteError`) döndürür ve hata kodunda `11000` (`E11000 duplicate key error`) görülür. Mongoose'daki `unique` bir doğrulayıcı (validator) değil, MongoDB'de benzersiz indeks oluşturan bir şema/indeks seçeneğidir. Hata yakalayıcı yardımcı fonksiyonum `err.code === 11000` durumunu yakalayıp bunu `409 Conflict` yanıtına dönüştürür.

### 3. Update Validators (Deney)
`findByIdAndUpdate` varsayılan seçeneklerle (`runValidators: false`) çalıştırıldığında gelecekteki bir `year` değerini şema kurallarına bakmadan günceller. `runValidators: true` verildiğinde ise güncelleme doğrulayıcıları çalışır ve geçersiz yıl için doğrulama hatası üretir. `PATCH` ve `PUT` için `find -> değiştir -> save()` kullanılmasının nedeni, belgenin tamamının (`read` ve `rating` gibi birbirine bağlı alanlar dahil) tam belge doğrulamasından geçmesini ve middleware/hook davranışlarının tutarlı çalışmasını sağlamaktır.

### 4. Not Found vs. Invalid
Geçersiz biçimli (`malformed`) bir `id`, `ObjectId` formatına uymadığı için sorgu/dönüşüm aşamasında `CastError` üretir ve API bunu `400 Bad Request` olarak yanıtlar. Geçerli biçimde (`well-formed`) ancak hiçbir belgeyle eşleşmeyen bir `id` ise MongoDB'de `null` döndürür ve API bunu `404 Not Found` olarak yanıtlar.

### 5. Embedding vs. Referencing
`tags` kitapla doğrudan ilişkili, küçük ve sınırlı (en fazla 5 adet) bir string listesi olduğu için kitap belgesine gömülür (`embedding`); `author` ise kendi yaşam döngüsüne, adını düzenleme/silme kurallarına ve birden fazla kitapla paylaşılmasına sahip ayrı bir kaynak olduğu için referanslanır (`referencing`). Eğer yazar biyografisi/profili sık güncellenen ve her kitap listelemesinde her zaman birlikte istenen sabit bir özet gerektirseydi ya da etiketlerin kendi ID'si ve metadata'sı olsaydı farklı bir modelleme tercih edilebilirdi.

### 6. Integrity and `populate` (Deney)
Silme öncesi kontrol kaldırılıp kitapları olan bir yazar silindiğinde, o yazarın kitabını `GET /api/books/:id` ile isterken `populate` edilen `author` alanı `null` döner (veya yazar belgesi artık bulunamadığı için eksik referans görünür). On kitaplık bir liste istendiğinde `populate('author')` ilgili kitapların yazar ID'lerini toplar ve `authors` koleksiyonuna referanslanan yazarlar için sorgu (genellikle tek bir `$in` sorgusu) göndererek belgeleri eşleştirir.

### 7. Secrets and Configuration
Bağlantı dizesi (`MONGODB_URI`) çalışma zamanında ortam değişkeni olarak okunur; şablon değeri `server/.env.example` içinde yer alır ve gerçek değerler yerel `server/.env` dosyasında tutulur. `.env` dosyası `.gitignore` ile engellendiği için depoya commit edilmez; bir ekip arkadaşı veya barındırılan veritabanı kullanan biri kod değiştirmeden yalnızca kendi `.env` (veya ortam değişkenleri) içindeki `MONGODB_URI` değerini değiştirerek bağlanır.

---

## Self-Study Notları

* **Case-insensitive başlık tekilliği (`title` + `author`):** *(Kullandığınız yaklaşımı — örneğin collation veya normalize edilmiş alan — ve nasıl test ettiğinizi özetleyin.)*
* **İstatistik hesabı (`GET /api/stats` — Aggregation Pipeline vs. JS):** *(Aggregation `$group` veya bellek/dizi işleme tercihinizi ve nedenini açıklayın.)*
* **`mongoose.isValidObjectId` vs. `mongoose.isObjectIdOrHexString`:** *(İkisi arasındaki farkı ve neden dikkatli kullanılması gerektiğini yazın.)*
* **Mongoose sorgu loglama ve `populate` davranışı:** *(Debug/log seçeneğiyle gördüğünüz sorguları ve `populate` davranışını özetleyin.)*
* **`lean()` ve `toJSON` transform etkisi:** *(`lean()` kullanıldığında düz JS nesnesi döndüğünü ve Mongoose şemasındaki `toJSON` transformunun otomatik çalışmayacağını — bu yüzden `_id` ve `__v` sızıntısına dikkat edilmesi gerektiğini açıklayın.)*
* **`docker compose logs` ile MongoDB loglarını inceleme:** *(Loglardan hangi bilgileri gözlemlediğinizi kısa notlarla ekleyin.)*

---

## Karşılaşılan Zorluklar ve Çözümler

* *(Geliştirme ve test sırasında karşılaştığınız teknik sorunları ve bunları nasıl çözdüğünüzü buraya ekleyin.)*