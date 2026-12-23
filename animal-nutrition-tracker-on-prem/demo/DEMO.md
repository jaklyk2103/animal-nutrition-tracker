# Animal NutriTracker — krótki przewodnik

Animal NutriTracker to mała aplikacja webowa do śledzenia tego, co zwierzę faktycznie zjada i wypija w ciągu dnia. Powstała, ponieważ mam kotkę wymagającą specjalistycznej opieki, która w dodatku bywa wybrednym niejadkiem. W okresie rekonwalescencji po poważnej operacji pilnowanie jej żywienia było kluczowe dla jej zdrowia.

Pomysł jest prosty: **ty ważysz miskę, aplikacja ogarnia resztę.**

Aplikacja jest głównie pomyślana pod smartfony, ale UI ma też tryb desktop. Interfejs jest dostępny po polsku i po angielsku.

Wszystkie zrzuty ekranu pochodzą z prawdziwego konta z moimi dwoma zwierzakami: kotką Daisy i psem Milką.

---

## 1. Dzisiaj — ekran główny

<img src="img/01-today.png" width="300" alt="Ekran Dzisiaj">

Tu trafiasz po zalogowaniu. Na górze są dwie liczby, o które w tym wszystkim chodzi:

- **Calories** — kalorie zjedzone dzisiaj do tej pory
- **Fluids** — płyny przyjęte dzisiaj do tej pory (liczy się woda dodana do jedzenia, ale też wilgoć zawarta w samej karmie)

Niżej jest lista dzisiejszych wpisów. Każdy to albo **Prepared**, albo **Consumed**, do tego wizyty w kuwecie i inne zdarzenia.

Duży przycisk **+** dodaje nowy wpis.

**Finish day** zamyka bieżący dzień, więc wszystko, co zapiszesz później — na przykład miska przygotowana późnym wieczorem na noc — liczy się już na jutro.

---

## 2. Dodawanie wpisu

Po dotknięciu **+** aplikacja zadaje jedno pytanie: _co się wydarzyło?_

| Wybierz, co się wydarzyło                                           | Wybierz rodzaj jedzenia                                                      |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| <img src="img/02-add-entry.png" width="280" alt="Co się wydarzyło"> | <img src="img/03-prepared-food.png" width="280" alt="Przygotowane jedzenie"> |

Można zapisać przygotowane jedzenie lub picie, zjedzenie/wypicie, przekąskę, siku, kupę i wymioty. Każdy formularz ma na dole przycisk z godziną, więc wpis można dodać z wcześniejszą porą, jeśli przypomniało ci się dopiero po godzinie.

### Przygotowanie miski

<img src="img/04-mix.png" width="300" alt="Formularz mieszanki">

**Mix**, czyli mieszanka, to najciekawszy przypadek. Podajesz, ile gramów suchej karmy, mokrej karmy i wody trafiło do miski, potem stawiasz całą miskę na wadze i wpisujesz wynik.

Dzięki temu aplikacja wie dwie rzeczy: z czego składa się jedzenie (żeby później policzyć kalorie i płyny) oraz ile waży pusta miska — tutaj sama wyliczyła 88 g. Nie trzeba tarować wagi ani pamiętać, ile waży która miska.

Każda mieszanka dostaje nazwę w stylu _Mix 2 (Wet 51 · Water 29)_, więc w ciągu dnia łatwo odróżnić miski od siebie.

### Zapisanie tego, co zostało zjedzone

<img src="img/05-ate-or-drank.png" width="300" alt="Formularz zjedzenia">

To oszczędza najwięcej czasu. Kiedy widzisz, że kot coś zjadł, **stawiasz miskę z powrotem na wadze i wpisujesz to, co pokazuje**. I tyle.

Aplikacja porównuje wynik z poprzednim odczytem dla tej miski i bierze różnicę. Przykład: miska suchej karmy po przygotowaniu ważyła 108,5 g; później waga pokazała 88,5 g, więc aplikacja zapisała 20 g zjedzone.

Miskę, którą ważysz, wybierasz z listy ostatnio używanych. Najnowsza jest podpowiedziana tuż pod listą.

### Przekąski

<img src="img/06-snack.png" width="300" alt="Formularz przekąski">

Smakołyki liczy się w sztukach, nie w gramach. Aplikacja pamięta przekąski, których już używałeś, i na bieżąco pokazuje kalorie przy zmianie ilości.

---

## 3. Historia

| Dzień po dniu                                                   | Rozwinięte podsumowanie                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="img/07-history.png" width="280" alt="Lista historii"> | <img src="img/08-history-expanded.png" width="280" alt="Rozwinięty dzień w historii"> |

Historia pokazuje jedną kartę na każdy dzień, z tymi samymi dwiema liczbami co ekran Dzisiaj. To jest widok do otwarcia u weterynarza albo wtedy, gdy chcesz sprawdzić, czy apetyt w ciągu tygodnia rośnie, czy spada.

Po rozwinięciu karty widać, ile którego jedzenia zostało danego dnia zjedzone, a na dole krótkie podsumowanie (mieszanki, sucha karma, przekąski).

Dotknięcie daty otwiera pełny zapis dnia:

| Pełny zapis dnia                                             | Poprawianie pomyłki                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| <img src="img/09-day-view.png" width="280" alt="Widok dnia"> | <img src="img/10-edit-delete.png" width="280" alt="Edycja lub usunięcie wpisu"> |

Każdy wpis można edytować albo usunąć z menu z trzema kropkami, a przyciskiem **+** da się dodać wpis także do dnia z przeszłości. Wpisałeś 12 zamiast 112? Poprawiasz, a sumy przeliczają się same.

---

## 4. Zwierzęta i udostępnianie

| Twoje zwierzęta                                                 | Ustawienia zwierzaka                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| <img src="img/11-animals.png" width="280" alt="Lista zwierząt"> | <img src="img/12-edit-animal.png" width="280" alt="Edycja zwierzaka"> |

Na jednym koncie można mieć wiele zwierząt — koty, psy i dowolne inne.

Każdy zwierzak ma własne ustawienia karmy: kalorie na 100 g suchej i mokrej karmy oraz to, ile wody zawiera każda z nich. Te wartości są na opakowaniu karmy i to z nich aplikacja przelicza gramy na kalorie i mililitry.

### Udostępnianie domownikom

<img src="img/13-share.png" width="300" alt="Okno udostępniania">

Karmienie zwierzaka rzadko jest zadaniem jednej osoby. Przez **Share** zapraszasz kogoś mailem, a kiedy zaakceptuje zaproszenie, oboje widzicie i uzupełniacie ten sam dziennik. Koniec z wiadomościami „dałeś jej już jeść?”.

Na liście widać, czy jesteś właścicielem zwierzaka (**Owner**), czy osobą zaproszoną przez kogoś innego (**Member**).

---

## 5. Przełączanie między zwierzętami

<img src="img/14-switch-animal.png" width="300" alt="Przełącznik zwierząt">

Dotknij imienia w lewym górnym rogu i wybierz innego zwierzaka. Ekrany Dzisiaj i Historia zawsze pokazują tego, który jest aktualnie wybrany.

---

## Typowe zastosowania

**Chory zwierzak albo rekonwalescencja.** Gdy odpowiednie żywienie zwierzęcia jest szczególnie istotne dla jego zdrowia aplikacja pomoże Ci uzyskiwać konkretne dane w łatwy sposób.

**Niejadek.** Kilka małych porcji dziennie, różne mieszanki mokrej karmy z wodą. W historii widać, które mieszanki faktycznie znikają, a które zostają w misce.

**Dieta.** Ustawiasz kaloryczność karmy i pilnujesz dziennej sumy — razem ze smakołykami.

**Problemy z nerkami albo układem moczowym.** W aplikacji liczone są płyny, można także notować wizyty w kuwecie, co daje ogólny obraz stanu nawodnienia zwierzęcia.

**Wspólna opieka.** Dwie osoby, jeden kot, jeden dziennik. Kto jest w domu, ten waży miskę, a druga osoba widzi to u siebie w telefonie.

**Wizyta u weterynarza.** Otwierasz Historię i pokazujesz ostatni tydzień dzień po dniu, razem z wymiotami i wizytami w kuwecie.

---

## Chcesz spróbować?

Aplikacja jest dostępna dla każdego: **<https://animal-nutritracker.jlykolab.com>**

<img src="img/15-register.png" width="300" alt="Formularz rejestracji">

Na ekranie logowania wybierz **Register** i załóż konto — wystarczy nazwa użytkownika, hasło, e-mail oraz imię i nazwisko. Ekran logowania i rejestracji też można przełączyć na polski.

Po rejestracji dodajesz pierwszego zwierzaka, wpisujesz wartości z opakowania karmy i możesz zacząć ważyć miskę.

### Aplikacja na telefonie

Animal NutriTracker to aplikacja PWA — działa w przeglądarce, ale można ją zainstalować na telefonie tak jak zwykłą aplikację. Nie potrzebujesz do tego sklepu z aplikacjami. Po instalacji na ekranie głównym pojawia się ikona **Animal NutriTracker**, a aplikacja otwiera się na pełnym ekranie, bez paska adresu przeglądarki.

**Android (Chrome)**

1. Otwórz <https://animal-nutritracker.jlykolab.com> w Chrome.
2. Chrome sam zaproponuje instalację — u góry ekranu pojawi się pasek **Zainstaluj aplikację Animal Nutrition Tracker**. Dotknij **Zainstaluj**.
3. Jeśli pasek zniknął albo się nie pojawił, otwórz menu **⋮** w prawym górnym rogu i wybierz **Zainstaluj i utwórz skrót**.

|                                    2. Propozycja instalacji                                    |                                           3. To samo z menu                                           |
| :--------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------: |
| <img src="img/19-android-banner.png" width="240" alt="Pasek z propozycją instalacji w Chrome"> | <img src="img/20-android-menu.png" width="240" alt="Pozycja Zainstaluj i utwórz skrót w menu Chrome"> |

**iPhone (Safari)**

1. Otwórz <https://animal-nutritracker.jlykolab.com> w Safari.
2. Dotknij przycisku menu po lewej stronie paska adresu.
3. Wybierz **Udostępnij**.
4. Przewiń listę i wybierz **Do ekranu głównego**, a potem potwierdź przyciskiem **Dodaj**.

|                              2. Menu strony                              |                                    3. Udostępnij                                    |                                4. Do ekranu głównego                                |
| :----------------------------------------------------------------------: | :---------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------: |
| <img src="img/16-ios-menu.jpg" width="240" alt="Przycisk menu w Safari"> | <img src="img/17-ios-share.jpg" width="240" alt="Pozycja Udostępnij w menu Safari"> | <img src="img/18-ios-add-to-home.jpg" width="240" alt="Pozycja Do ekranu głównego"> |
