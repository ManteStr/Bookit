<?php
declare(strict_types=1);

/**
 * BookIT API: vienintelis įėjimo taškas. Visos užklausos eina per čia.
 *
 * Kad pridėtumėte naują maršrutą:
 *   1) parašykite funkciją api/routes/<failas>.php
 *   2) įtraukite failą žemiau (require_once)
 *   3) įrašykite eilutę į $routes: 'METODAS maršrutas' => 'funkcija'
 */

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/routes/ping.php';
require_once __DIR__ . '/routes/auth.php';
require_once __DIR__ . '/routes/rooms.php';
require_once __DIR__ . '/routes/reservations.php';
require_once __DIR__ . '/routes/admin.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$routes = [
    'GET ping'           => 'route_ping',
    'GET auth/me'        => 'route_auth_me',
    'POST auth/register' => 'route_auth_register',
    'POST auth/login'    => 'route_auth_login',
    'POST auth/logout'   => 'route_auth_logout',
    'GET rooms'          => 'route_rooms_list',
    'GET reservations'          => 'route_reservations_list',
    'GET reservations/mine'     => 'route_reservations_mine',
    'GET reservations/subscriptions' => 'route_reservations_subscriptions',
    'POST reservations/create' => 'route_reservations_create',
    'POST reservations/cancel' => 'route_reservations_cancel',
    'POST reservations/confirm' => 'route_reservations_confirm',
    'POST reservations/subscribe' => 'route_reservations_subscribe',
    'POST reservations/unsubscribe' => 'route_reservations_unsubscribe',

    // Administratorius (visi tikrina require_admin)
    'GET admin/rooms'             => 'route_admin_rooms_list',
    'POST admin/rooms/save'       => 'route_admin_rooms_save',
    'GET admin/libraries'         => 'route_admin_libraries_list',
    'POST admin/libraries/save'   => 'route_admin_libraries_save',
    'POST admin/libraries/map'    => 'route_admin_libraries_map',
    'GET admin/users'             => 'route_admin_users_list',
    'GET admin/reservations'      => 'route_admin_reservations_list',
    'POST admin/reservations/cancel' => 'route_admin_reservations_cancel',
    'POST admin/users/update'     => 'route_admin_users_update',
    'POST admin/users/create'     => 'route_admin_users_create',
];

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $route  = request_route();
    $key    = $method . ' ' . $route;

    if (isset($routes[$key])) {
        $routes[$key]();
    }

    // Maršrutas yra, bet kitas HTTP metodas?
    foreach (array_keys($routes) as $known) {
        if (substr($known, strpos($known, ' ') + 1) === $route) {
            json_error('Šis metodas čia nepalaikomas.', 405);
        }
    }
    json_error('Nežinomas API maršrutas.', 404);
} catch (Throwable $e) {
    // Tikslią klaidą rašome į Apache klaidų žurnalą (xampp/apache/logs/error.log),
    // o naršyklei siunčiame bendrą tekstą, kad neatskleistume vidinių detalių.
    error_log('BookIT API klaida: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    json_error('Serverio klaida. Bandykite dar kartą vėliau.', 500);
}
