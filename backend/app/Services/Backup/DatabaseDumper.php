<?php

namespace App\Services\Backup;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Writes a full SQL backup of the database to a gzip file, in pure PHP — the hosting has
 * no terminal, so mysqldump cannot be relied on. The file imports with phpMyAdmin.
 */
final class DatabaseDumper
{
    /** @param array<int, string> $structureOnly tables written without their rows (e.g. personal data) */
    public static function dump(string $gzPath, array $structureOnly = []): void
    {
        $out = gzopen($gzPath, 'wb6');
        if ($out === false) {
            throw new RuntimeException('Could not create the backup file.');
        }

        $connection = DB::connection();
        $driver = $connection->getDriverName();
        $pdo = $connection->getPdo();
        $write = fn (string $s) => gzwrite($out, $s);

        $write('-- DIO Solutions website database backup'."\n");
        $write('-- Created: '.now()->toDateTimeString().' ('.config('app.timezone').")\n");
        $write("-- Restore: phpMyAdmin → select the database → Import → choose this file.\n\n");

        if ($driver === 'sqlite') {
            $tables = array_column($connection->select("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"), 'name');
        } else {
            $write("SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\nSET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n\n");
            $tables = array_map(fn ($row) => array_values((array) $row)[0], $connection->select('SHOW FULL TABLES WHERE Table_type = \'BASE TABLE\''));
        }

        foreach ($tables as $table) {
            $q = $driver === 'sqlite' ? '"'.$table.'"' : '`'.str_replace('`', '``', $table).'`';

            if ($driver === 'sqlite') {
                $create = $connection->selectOne("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", [$table])->sql;
            } else {
                $create = array_values((array) $connection->selectOne("SHOW CREATE TABLE {$q}"))[1];
            }
            $write("DROP TABLE IF EXISTS {$q};\n{$create};\n\n");

            if (in_array($table, $structureOnly, true)) {
                continue;
            }
            $statement = $pdo->query("SELECT * FROM {$q}");
            $batch = [];
            $columns = null;
            while ($row = $statement->fetch(\PDO::FETCH_ASSOC)) {
                $columns ??= implode(', ', array_map(fn ($c) => $driver === 'sqlite' ? '"'.$c.'"' : '`'.str_replace('`', '``', $c).'`', array_keys($row)));
                $batch[] = '('.implode(', ', array_map(fn ($v) => $v === null ? 'NULL' : (is_int($v) || is_float($v) ? (string) $v : $pdo->quote((string) $v)), $row)).')';
                if (count($batch) === 200) {
                    $write("INSERT INTO {$q} ({$columns}) VALUES\n".implode(",\n", $batch).";\n");
                    $batch = [];
                }
            }
            if ($batch) {
                $write("INSERT INTO {$q} ({$columns}) VALUES\n".implode(",\n", $batch).";\n");
            }
            $write("\n");
        }

        if ($driver !== 'sqlite') {
            $write("SET FOREIGN_KEY_CHECKS = 1;\n");
        }
        gzclose($out);
    }
}
