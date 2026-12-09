# Telegram Forms Integration - End-to-End Test Scenarios

## Overview
This document describes manual test scenarios for the Telegram forms processing workflow:
Admin opens dialog → Sees Telegram forms → Clicks "Create Order" → Redirected to order-edit with pre-filled data → Creates work order

---

## Test Scenario 1: Perfect Match (Client + Motorcycle Found)

### Setup
- Client exists: **John Doe** with phone **+380 50 123 4567**
- Motorcycle: **Honda CB650R** (year 2021) owned by John Doe

### Telegram Form Data
```
userName: "John Doe"
phone: "+380501234567"
bikeBrand: "Honda CB650R"
service: "Oil and filter change"
serviceDetails: "Regular scheduled maintenance"
```

### Expected Flow
1. Admin opens dialog with Telegram forms
2. Admin clicks "Create Order" button on this form
3. **Redirected to**: `/orders/create?clientId=client-1&clientMode=select&motorcycleId=moto-1&motoMode=select&title=Oil%20and%20filter%20change&description=Regular%20scheduled%20maintenance`

### Expected Form State in order-edit
- ✅ Client mode: **Select** (not manual)
- ✅ Client selected: **John Doe**
- ✅ Motorcycle mode: **Select** (not manual)
- ✅ Motorcycle selected: **Honda CB650R (2021)**
- ✅ Title: **"Oil and filter change"**
- ✅ Description: **"Regular scheduled maintenance"**

### Admin Actions
1. Add labor items (e.g., "Oil change" - 0.5 hours)
2. Add parts (e.g., "Oil filter" - 1x)
3. Click Save

### Result
✅ Order created successfully with all data pre-filled

---

## Test Scenario 2: Client Found, Motorcycle Not in Database

### Setup
- Client exists: **Jane Smith** with phone **+380 50 222 3333**
- Telegram form mentions: **Kawasaki Ninja** (but Jane owns Yamaha MT-07)

### Telegram Form Data
```
userName: "Jane Smith"
phone: "+380502223333"
bikeBrand: "Kawasaki Ninja H2"
service: "Pre-purchase inspection"
serviceDetails: null
```

### Expected Flow
1. Client is found by phone ✅
2. Motorcycle is NOT found in Jane's fleet → Falls back to **manual mode**
3. **Redirected to**: `/orders/create?clientId=client-2&clientMode=select&motoMode=manual&bikeBrand=Kawasaki%20Ninja%20H2&title=Pre-purchase%20inspection`

### Expected Form State
- ✅ Client mode: **Select**
- ✅ Client selected: **Jane Smith**
- ✅ Motorcycle mode: **Manual** (with bikeBrand pre-filled)
- ✅ Make: **"Kawasaki"** (extracted from "Kawasaki Ninja H2")
- ✅ Model: **"Ninja H2"** (extracted from "Kawasaki Ninja H2")
- ✅ Title: **"Pre-purchase inspection"**

### Admin Actions
1. Fill in Year (e.g., 2023)
2. Optionally add VIN or License Plate
3. Select motorcycle from client's fleet OR continue with manual data
4. Add labor items
5. Click Save

### Result
✅ Order created with manually entered motorcycle data

---

## Test Scenario 3: Cyrillic Brand Matching (Language Support)

### Setup
- Client exists with Ukrainian/Russian phone
- Motorcycle: **Honda CB650R**

### Telegram Form Data
```
userName: "Користувач"
phone: "+380501234567"
bikeBrand: "хонда" (Ukrainian for Honda)
service: "Техническое обслуживание"
serviceDetails: "Плановое ТО"
```

### Expected Flow
1. Phone matches John Doe ✅
2. **Transliteration**: "хонда" → "khonda" → matches "Honda" via fuzzy matching ✅
3. **Redirected to**: `/orders/create?clientId=client-1&clientMode=select&motorcycleId=moto-1&motoMode=select&...`

### Expected Result
✅ Motorcycle correctly matched despite Cyrillic input

---

## Test Scenario 4: Harley-Davidson Special Case

### Setup
- Client exists: **Jane Smith** with phone **+380 50 222 3333**
- Motorcycle: **Harley-Davidson CVO Road Glide** (year 2022)

### Telegram Form Data
```
userName: "Jane Smith"
phone: "380502223333" (no +)
bikeBrand: "Harley-Davidson CVO Road Glide"
service: "Full maintenance"
serviceDetails: "Annual service with wheel alignment"
```

### Expected Flow
1. Phone normalized: "380502223333" → matches **Jane Smith** ✅
2. Brand "Harley-Davidson CVO Road Glide" correctly parsed ✅
3. Motorcycle found in Jane's fleet ✅

### Expected Result
✅ Order created with Harley-Davidson correctly matched

---

## Test Scenario 5: New Client (No Phone Match)

### Setup
- New customer, phone **+380 99 999 9999** (not in database)
- Motorcycle: **Yamaha MT-09** (unknown brand in Telegram form)

### Telegram Form Data
```
userName: "Ivan Novak"
phone: "+380999999999"
bikeBrand: "Yamaha"
service: "Emergency repair"
serviceDetails: "Bike broke down, needs immediate diagnosis"
```

### Expected Flow
1. Client NOT found by phone → Falls back to **manual mode**
2. Motorcycle NOT found (no client reference) → Falls back to **manual mode**
3. **Redirected to**: `/orders/create?clientMode=manual&motoMode=manual&bikeBrand=Yamaha&title=Emergency%20repair&description=Bike%20broke%20down%2C%20needs%20immediate%20diagnosis`

### Expected Form State
- ✅ Client mode: **Manual**
- ✅ Motorcycle mode: **Manual**
- ✅ Make: **"Yamaha"**
- ✅ Title: **"Emergency repair"**
- ✅ Description: **"Bike broke down, needs immediate diagnosis"**

### Admin Actions
1. Fill in client name (First + Last)
2. Fill in client phone
3. Fill in motorcycle Model, Year, License Plate
4. Add labor items
5. Click Save → Creates **NEW CLIENT** and **NEW MOTORCYCLE** automatically

### Result
✅ New client and motorcycle created, order associated with them

---

## Test Scenario 6: Long Service Description (Truncation)

### Setup
- Client: **John Doe** with phone **+380 50 123 4567**
- Service title: Very long text > 120 characters

### Telegram Form Data
```
userName: "John Doe"
phone: "+380501234567"
bikeBrand: "Honda"
service: "Lorem ipsum dolor sit amet consectetur adipisicing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua" (150 chars)
serviceDetails: "Additional details here"
```

### Expected Flow
1. Service title truncated to **120 characters** (form validator limit)
2. Description remains full

### Expected Result
✅ Title properly truncated in order-edit form

---

## Test Scenario 7: Phone Number Normalization

### Setup
- Client: **Jane Smith** with phone stored as **380502223333**
- Telegram form provides: **+38 (050) 222-3333** (different formatting)

### Expected Flow
1. Normalize both: remove spaces, dashes, parentheses, + sign
2. Compare: "380502223333" === "380502223333" ✅

### Expected Result
✅ Client found despite different phone formatting

---

## Test Scenario 8: Fuzzy Matching with Typos

### Setup
- Client: **John Doe** has motorcycle **Honda CB650R**
- Telegram form has typo: **"Hoda"** instead of **"Honda"**

### Telegram Form Data
```
phone: "+380501234567"
bikeBrand: "Hoda" (typo)
```

### Expected Flow
1. Fuzzy matching via Levenshtein distance
2. "Hoda" vs "Honda" = 1 edit distance (acceptable)
3. Motorcycle matched ✅

### Expected Result
✅ Fuzzy matching successfully handles minor typos

---

## Manual Testing Checklist

### Prerequisites
- [ ] Application running locally
- [ ] Mock Telegram forms visible in dialog
- [ ] Sample clients and motorcycles in database
- [ ] Browser DevTools open to verify query params

### Test Execution

#### Test 1: Perfect Match
- [ ] Open Telegram forms dialog
- [ ] See form from John Doe
- [ ] Click "Create Order"
- [ ] Verify query params in URL bar
- [ ] Verify all form fields pre-filled correctly
- [ ] Fill in labor items
- [ ] Save successfully

#### Test 2: Fallback to Manual
- [ ] Test form with unknown motorcycle
- [ ] Verify motorcycle mode is "manual"
- [ ] Verify make/model extracted from bikeBrand
- [ ] Fill remaining fields
- [ ] Save successfully

#### Test 3: Cyrillic Input
- [ ] Test with Ukrainian/Russian bike brand
- [ ] Verify correct matching despite language
- [ ] Order created successfully

#### Test 4: New Client
- [ ] Test form with non-existent phone
- [ ] Verify clientMode is "manual"
- [ ] Verify motoMode is "manual"
- [ ] Fill in all client and motorcycle details
- [ ] Save → new client and motorcycle created

#### Test 5: Long Description
- [ ] Submit form with service > 120 chars
- [ ] Verify title truncated in form
- [ ] Order saves successfully

### Success Criteria
- ✅ All query parameters correctly passed
- ✅ Form fields pre-populated as expected
- ✅ Client matching works (exact and fuzzy)
- ✅ Motorcycle matching works (multilingual)
- ✅ Fallback to manual mode when no match
- ✅ Order created successfully with pre-filled data
- ✅ New clients/motorcycles created when needed

---

## Implementation Details

### Query Parameters Format
```
/orders/create?
  clientMode=select|manual
  &motoMode=select|manual
  &clientId=<id>
  &motorcycleId=<id>
  &bikeBrand=<brand>
  &title=<service>
  &description=<serviceDetails>
```

### Phone Normalization
- Removes: spaces, dashes, parentheses, +/++ signs
- Keeps: digits only
- Matches both incoming and stored phones

### Motorcycle Matching Strategy
1. **Exact match**: "Honda CB650R" in database
2. **Transliteration**: "хонда" → "khonda" → "Honda"
3. **Fuzzy match**: "Hoda" → Levenshtein distance ≤ 40% of query length
4. **Fallback**: No match → manual mode + bikeBrand parameter

### Brand Parsing
- "Honda CB650R" → make: "Honda", model: "CB650R"
- "Harley-Davidson CVO Road Glide" → make: "Harley-Davidson", model: "CVO Road Glide"
- "BMW" → make: "BMW", model: "" (auto-filled in form)

---

## Debugging Tips

### Check Query Params
Open browser DevTools → Network tab → Find `/orders/create` request → Check URL query string

### Check Form Values
In browser console:
```javascript
// After page loads
const form = document.querySelector('form');
console.log(form.value);
```

### Check Service Matching
In browser console:
```javascript
// Inject service and test matching
const service = TestBed.inject(TelegramFormsDialogService);
const testForm = { ... };
service.processForm(testForm);
```

### Mock Telegram Form
Add to browser console to simulate form:
```javascript
// In TelegramStore
telegramStore.forms.set([{
  userId: 123,
  userName: "Test User",
  phone: "+380501234567",
  bikeBrand: "Honda CB650R",
  service: "Test Service",
  serviceDetails: "Test Details",
  submittedAt: new Date().toISOString(),
}]);
```

---

## Notes

- All phone numbers in examples use Ukrainian format (+380 prefix)
- Test data uses mock clients/motorcycles from `clients.store.ts`
- Cyrillic matching requires working transliteration function
- Fuzzy matching has built-in tolerance for minor typos
- New clients/motorcycles are auto-created if not found (in manual mode)
