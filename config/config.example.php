<?php
/**
 * Copy this file to config/config.php and enter your local XAMPP MySQL credentials.
 * config/config.php is ignored by Git so each developer keeps their own local settings.
 */

return [
    'db' => [
        'host'    => '127.0.0.1',
        'port'    => '3306',
        'name'    => 'db_bookit',
        'user'    => 'root', // Enter your MySQL username (e.g. root)
        'pass'    => '', // Enter your MySQL password
        'charset' => 'utf8mb4',
    ],
    // Gmail SMTP: use a Google App Password, never your normal Gmail password.
    'mail' => [
        'enabled' => true,
        'host' => 'smtp.gmail.com',
        'port' => 587,
        'username' => 'mante.str101@gmail.com',
        'password' => 'ineg nlhd wvhb jjcu',
        'from_email' => 'mante.str101@gmail.com',
        'from_name' => 'BookIT',
        // Frontend URL used in confirmation links. Adjust if your local URL differs.
        'frontend_url' => 'http://localhost:5173',
    ],
];
