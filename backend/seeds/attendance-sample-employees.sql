-- Optional sample data for the Attendance module (development / demo databases only).
-- Run AFTER the migrations. Inserts 10 ACTIVE + 1 INACTIVE employees ONLY when the
-- `employees` table is completely empty. Existing employees are never changed.
INSERT INTO
    employees (
        employee_no,
        first_name,
        last_name,
        email,
        phone,
        department,
        designation,
        employment_status,
        salary_frequency,
        current_salary,
        joined_on
    )
SELECT
    t.employee_no,
    t.first_name,
    t.last_name,
    t.email,
    t.phone,
    t.department,
    t.designation,
    t.employment_status,
    'MONTHLY',
    t.current_salary,
    t.joined_on
FROM
    (
        SELECT
            'KF01' AS employee_no,
            'Arun' AS first_name,
            'Kumar' AS last_name,
            'arun.kumar@example.com' AS email,
            '9000000001' AS phone,
            'Production' AS department,
            'Carpenter' AS designation,
            'ACTIVE' AS employment_status,
            24000 AS current_salary,
            '2024-01-10' AS joined_on
        UNION ALL
        SELECT
            'KF02',
            'Bala',
            'Murugan',
            'bala.murugan@example.com',
            '9000000002',
            'Production',
            'Carpenter',
            'ACTIVE',
            24000,
            '2024-02-05'
        UNION ALL
        SELECT
            'KF03',
            'Chitra',
            'Devi',
            'chitra.devi@example.com',
            '9000000003',
            'Upholstery',
            'Upholsterer',
            'ACTIVE',
            22000,
            '2024-02-19'
        UNION ALL
        SELECT
            'KF04',
            'Dinesh',
            'Raj',
            'dinesh.raj@example.com',
            '9000000004',
            'Upholstery',
            'Upholsterer',
            'ACTIVE',
            22000,
            '2024-03-04'
        UNION ALL
        SELECT
            'KF05',
            'Elango',
            'S',
            'elango.s@example.com',
            '9000000005',
            'Finishing',
            'Polisher',
            'ACTIVE',
            21000,
            '2024-03-18'
        UNION ALL
        SELECT
            'KF06',
            'Fathima',
            'Begum',
            'fathima.begum@example.com',
            '9000000006',
            'Finishing',
            'Quality Inspector',
            'ACTIVE',
            26000,
            '2024-04-01'
        UNION ALL
        SELECT
            'KF07',
            'Gopal',
            'Krishnan',
            'gopal.krishnan@example.com',
            '9000000007',
            'Sales',
            'Sales Executive',
            'ACTIVE',
            28000,
            '2024-04-15'
        UNION ALL
        SELECT
            'KF08',
            'Hema',
            'Latha',
            'hema.latha@example.com',
            '9000000008',
            'Sales',
            'Showroom Associate',
            'ACTIVE',
            20000,
            '2024-05-06'
        UNION ALL
        SELECT
            'KF09',
            'Ilango',
            'V',
            'ilango.v@example.com',
            '9000000009',
            'Logistics',
            'Driver',
            'ACTIVE',
            23000,
            '2024-05-20'
        UNION ALL
        SELECT
            'KF10',
            'Janaki',
            'Priya',
            'janaki.priya@example.com',
            '9000000010',
            'Accounts',
            'Accountant',
            'ACTIVE',
            30000,
            '2024-06-03'
        UNION ALL
        SELECT
            'KF11',
            'Karthik',
            'Rajan',
            'karthik.rajan@example.com',
            '9000000011',
            'Logistics',
            'Helper',
            'INACTIVE',
            18000,
            '2023-08-14'
    ) AS t
WHERE
    NOT EXISTS (
        SELECT
            1
        FROM
            employees
    );