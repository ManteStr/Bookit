<?php
declare(strict_types=1);

/** Sends BookIT mail through Gmail SMTP using PHPMailer. */
function bookit_send_email(string $to, string $toName, string $subject, string $html, string $text): bool
{
    $config = require __DIR__ . '/../../config/config.php';
    $mail = $config['mail'] ?? [];
    if (empty($mail['enabled'])) {
        throw new RuntimeException('El. pašto siuntimas išjungtas config/config.php faile.');
    }
    $autoload = __DIR__ . '/../../vendor/autoload.php';
    if (!is_file($autoload)) {
        throw new RuntimeException('Nerasta PHPMailer biblioteka. Paleiskite composer install projekto šaknyje.');
    }
    require_once $autoload;
    $sender = trim((string)($mail['from_email'] ?? ''));
    $username = trim((string)($mail['username'] ?? ''));
    $password = preg_replace('/\s+/', '', (string)($mail['password'] ?? ''));
    if ($sender === '' || $username === '' || $password === '' || str_contains($password, 'PASTE_YOUR_')) {
        throw new RuntimeException('Užpildykite Gmail nustatymus config/config.php faile.');
    }

    $mailer = new PHPMailer\PHPMailer\PHPMailer(true);
    $mailer->isSMTP();
    $mailer->Host = (string)($mail['host'] ?? 'smtp.gmail.com');
    $mailer->SMTPAuth = true;
    $mailer->Username = $username;
    $mailer->Password = $password;
    $mailer->SMTPSecure = PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
    $mailer->Port = (int)($mail['port'] ?? 587);
    $mailer->CharSet = 'UTF-8';
    $mailer->setFrom($sender, (string)($mail['from_name'] ?? 'BookIT'));
    $mailer->addAddress($to, $toName);
    $mailer->isHTML(true);
    $mailer->Subject = $subject;
    $mailer->Body = $html;
    $mailer->AltBody = $text;
    $mailer->send();
    return true;
}

function bookit_frontend_url(): string
{
    $config = require __DIR__ . '/../../config/config.php';
    return rtrim((string)($config['mail']['frontend_url'] ?? 'http://localhost:5173'), '/');
}

/** Notifies active subscriptions whose requested interval overlaps a freed slot. */
function bookit_notify_freed_slot(PDO $pdo, int $roomId, string $date, string $start, string $end): void
{
    $stmt = $pdo->prepare(
        "SELECT p.prenumeratos_id, p.kambario_id, p.data, p.pradzios_laikas, p.pabaigos_laikas,
                v.el_pastas, v.vardas, k.pavadinimas AS kambarys, k.kambario_nr,
                b.pavadinimas AS biblioteka
           FROM pranesimu_prenumeratos p
           JOIN vartotojai v ON v.vartotojo_id = p.vartotojo_id
           JOIN kambariai k ON k.kambario_id = p.kambario_id
           JOIN bibliotekos b ON b.bibliotekos_id = k.bibliotekos_id
          WHERE p.kambario_id = ? AND p.data = ? AND p.statusas = 'aktyvi'
            AND p.pradzios_laikas < ? AND p.pabaigos_laikas > ?"
    );
    $stmt->execute([$roomId, $date, $end, $start]);
    foreach ($stmt->fetchAll() as $row) {
        $id = (int)$row['prenumeratos_id'];
        try {
            $when = htmlspecialchars($date . ' ' . substr((string)$row['pradzios_laikas'],0,5) . '–' . substr((string)$row['pabaigos_laikas'],0,5), ENT_QUOTES, 'UTF-8');
            $room = htmlspecialchars((string)$row['kambarys'] . ' ' . (string)$row['kambario_nr'], ENT_QUOTES, 'UTF-8');
            $calendarUrl = bookit_frontend_url() . '/kalendorius?room_id=' . rawurlencode((string)$row['kambario_id']) . '&date=' . rawurlencode((string)$row['data']);
            $safeCalendarUrl = htmlspecialchars($calendarUrl, ENT_QUOTES, 'UTF-8');
            $html = '<p>Sveiki, ' . htmlspecialchars((string)$row['vardas'], ENT_QUOTES, 'UTF-8') . '!</p><p>Jūsų norima rezervacija gali būti atsilaisvinusi:</p><p><strong>' . $room . '</strong><br>' . $when . '</p><p><a href="' . $safeCalendarUrl . '">Atidaryti šio kambario kalendorių</a></p>';
            bookit_send_email((string)$row['el_pastas'], (string)$row['vardas'], 'BookIT: kambarys gali būti atsilaisvinęs', $html, 'Jūsų stebėtas kambario laikas gali būti atsilaisvinęs: ' . $when . '. Atidaryti šio kambario kalendorių: ' . $calendarUrl);
            $update = $pdo->prepare("UPDATE pranesimu_prenumeratos SET statusas = 'issiusta' WHERE prenumeratos_id = ? AND statusas = 'aktyvi'");
            $update->execute([$id]);
        } catch (Throwable $e) {
            error_log('BookIT pranešimo prenumerata #' . $id . ': ' . $e->getMessage());
        }
    }
}

/** Frees expired unconfirmed reservations and notifies subscribers. */
function bookit_expire_pending_reservations(PDO $pdo): void
{
    $stmt = $pdo->query(
        "SELECT rezervacijos_id, kambario_id, data, pradzios_laikas, pabaigos_laikas
           FROM rezervacijos WHERE busena = 'nepatvirtinta' AND galioja_iki IS NOT NULL AND galioja_iki < NOW()"
    );
    foreach ($stmt->fetchAll() as $row) {
        $update = $pdo->prepare("UPDATE rezervacijos SET busena = 'atsaukta', patvirtinimo_zetonas = NULL WHERE rezervacijos_id = ? AND busena = 'nepatvirtinta'");
        $update->execute([(int)$row['rezervacijos_id']]);
        if ($update->rowCount() === 1) {
            bookit_notify_freed_slot($pdo, (int)$row['kambario_id'], (string)$row['data'], (string)$row['pradzios_laikas'], (string)$row['pabaigos_laikas']);
        }
    }
}
