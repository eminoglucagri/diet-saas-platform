-- One-off admin password reset for super admin user
UPDATE auth.users
SET encrypted_password = crypt('Cagri123.', gen_salt('bf', 10)),
    updated_at = now()
WHERE id = 'bfe1aa5b-b197-4fa5-a4d9-a32724fc7852';