variable "my_compartment_id" {
  default = "ocid1.compartment.oc1..aaaaaaaa5zbgk63buau7eukjy7djkyiiky7ayfsjm27vvht2qlkgr3kgj7za"
}

# Backend environment variables (set these via terraform.tfvars or environment)
variable "secret_key" {
  description = "Secret key for JWT tokens"
  type        = string
  sensitive   = true
}

variable "razorpay_key_id" {
  description = "Razorpay API Key ID"
  type        = string
  sensitive   = true
  default     = ""
}

variable "razorpay_key_secret" {
  description = "Razorpay API Key Secret"
  type        = string
  sensitive   = true
  default     = ""
}

variable "google_client_id" {
  description = "Google OAuth Client ID (optional)"
  type        = string
  sensitive   = true
  default     = ""
}

variable "google_client_secret" {
  description = "Google OAuth Client Secret (optional)"
  type        = string
  sensitive   = true
  default     = ""
}

variable "region" {
  default = "ap-hyderabad-1"
}

provider "oci" {
  region = var.region
}

provider "random" {
}

data "oci_objectstorage_namespace" "user_namespace" {
  compartment_id = var.my_compartment_id
}

# --- 1. FRONTEND: THE BUCKET ---
resource "oci_objectstorage_bucket" "frontend_bucket" {
  compartment_id = var.my_compartment_id
  namespace      = data.oci_objectstorage_namespace.user_namespace.namespace
  name           = "tejaswi-app-frontend"
  access_type    = "ObjectRead" 
  storage_tier   = "Standard"
  
  # Allow bucket to be destroyed even if it has objects
  # Objects will be deleted first by Terraform
  lifecycle {
    create_before_destroy = true
  }
}

# Local value for the base URL (after bucket is defined)
locals {
  bucket_base_url = "https://objectstorage.ap-hyderabad-1.oraclecloud.com/n/${data.oci_objectstorage_namespace.user_namespace.namespace}/b/${oci_objectstorage_bucket.frontend_bucket.name}/o"
}

# --- 2. Upload index.html with base tag injection and path fixes ---
resource "oci_objectstorage_object" "upload_index_html" {
  bucket    = oci_objectstorage_bucket.frontend_bucket.name
  namespace = data.oci_objectstorage_namespace.user_namespace.namespace
  object    = "index.html"
  content_type = "text/html"
  
  # Read the HTML file, inject base tag, and fix remaining absolute paths
  content = replace(
    replace(
      replace(
        file("${path.module}/frontend/build/index.html"),
        "<head>",
        "<head><base href=\"${local.bucket_base_url}/\">"
      ),
      "href=\"/manifest.json\"",
      "href=\"manifest.json\""
    ),
    "href=\"/icon-",
    "href=\"icon-"
  )
  
  depends_on = [oci_objectstorage_bucket.frontend_bucket]
}

# --- 3. Upload all other files from ./frontend/build folder ---
resource "oci_objectstorage_object" "upload_frontend" {
  for_each = {
    for file in fileset("${path.module}/frontend/build", "**/*") :
    file => file
    if file != "index.html"  # Exclude index.html as it's handled separately
  }

  bucket    = oci_objectstorage_bucket.frontend_bucket.name
  namespace = data.oci_objectstorage_namespace.user_namespace.namespace
  object    = each.value
  source    = "${path.module}/frontend/build/${each.value}"
  
  # Enhanced content type mapping
  content_type = lookup({
    "html" = "text/html",
    "css"  = "text/css",
    "js"   = "application/javascript",
    "png"  = "image/png",
    "jpg"  = "image/jpeg",
    "jpeg" = "image/jpeg",
    "svg"  = "image/svg+xml",
    "gif"  = "image/gif",
    "ico"  = "image/x-icon",
    "json" = "application/json",
    "map"  = "application/json",
    "woff" = "font/woff",
    "woff2" = "font/woff2",
    "ttf"  = "font/ttf",
    "eot"  = "application/vnd.ms-fontobject",
    "txt"  = "text/plain",
    "xml"  = "application/xml"
  }, split(".", each.value)[length(split(".", each.value)) - 1], "application/octet-stream")
  
  depends_on = [oci_objectstorage_bucket.frontend_bucket]
}

output "frontend_url" {
  value = "${local.bucket_base_url}/index.html"
}

output "bucket_base_url" {
  value = "${local.bucket_base_url}/"
  description = "Base URL for all assets - used in the base tag"
}

# ============================================================================
# BACKEND DEPLOYMENT
# ============================================================================

# Get availability domains
data "oci_identity_availability_domains" "ads" {
  compartment_id = var.my_compartment_id
}

# Create VCN for backend infrastructure
resource "oci_core_vcn" "backend_vcn" {
  compartment_id = var.my_compartment_id
  cidr_blocks    = ["10.0.0.0/16"]
  display_name    = "societyapp-vcn"
  dns_label       = "societyapp"
}

locals {
  vcn_id = oci_core_vcn.backend_vcn.id
}

# Internet Gateway
resource "oci_core_internet_gateway" "backend_igw" {
  compartment_id = var.my_compartment_id
  vcn_id         = local.vcn_id
  display_name   = "societyapp-igw"
  enabled        = true
}

# Public Subnet
resource "oci_core_subnet" "backend_public_subnet" {
  compartment_id    = var.my_compartment_id
  vcn_id            = local.vcn_id
  cidr_block        = "10.0.1.0/24"
  display_name       = "societyapp-public-subnet"
  dns_label          = "public"
  security_list_ids   = [oci_core_security_list.backend_security_list.id]
  route_table_id     = oci_core_route_table.backend_route_table.id
}

# Route Table
resource "oci_core_route_table" "backend_route_table" {
  compartment_id = var.my_compartment_id
  vcn_id         = local.vcn_id
  display_name   = "societyapp-route-table"

  route_rules {
    network_entity_id = oci_core_internet_gateway.backend_igw.id
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
  }
}

# Security List
resource "oci_core_security_list" "backend_security_list" {
  compartment_id = var.my_compartment_id
  vcn_id         = local.vcn_id
  display_name   = "societyapp-security-list"

  # Allow inbound HTTP
  ingress_security_rules {
    protocol    = "6" # TCP
    source      = "0.0.0.0/0"
    source_type = "CIDR_BLOCK"
    tcp_options {
      min = 8000
      max = 8000
    }
  }

  # Allow inbound HTTPS
  ingress_security_rules {
    protocol    = "6" # TCP
    source      = "0.0.0.0/0"
    source_type = "CIDR_BLOCK"
    tcp_options {
      min = 443
      max = 443
    }
  }

  # Allow inbound PostgreSQL (from container instance and for management)
  ingress_security_rules {
    protocol    = "6" # TCP
    source      = "10.0.0.0/16"  # Allow from VCN
    source_type = "CIDR_BLOCK"
    tcp_options {
      min = 5432
      max = 5432
    }
  }

  # Allow all outbound
  egress_security_rules {
    protocol         = "all"
    destination      = "0.0.0.0/0"
    destination_type = "CIDR_BLOCK"
  }
}

# Container Registry Repository for Backend
resource "oci_artifacts_container_repository" "backend_repository" {
  compartment_id = var.my_compartment_id
  display_name    = "societyapp-backend"
  is_public       = true
}

# Generate random password for database
resource "random_password" "db_password" {
  length  = 16
  special = true
}

# Get Oracle Linux image for PostgreSQL
data "oci_core_images" "oracle_linux_images" {
  compartment_id           = var.my_compartment_id
  operating_system         = "Oracle Linux"
  operating_system_version = "8"
  shape                    = "VM.Standard.E2.1"
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

# Compute Instance for PostgreSQL Database
resource "oci_core_instance" "postgres_db" {
  compartment_id      = var.my_compartment_id
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[0].name
  display_name        = "societyapp-postgres-db"
  shape               = "VM.Standard.E2.1"  # Always Free eligible (fixed shape, no shape_config needed)

  source_details {
    source_type = "image"
    source_id   = data.oci_core_images.oracle_linux_images.images[0].id
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.backend_public_subnet.id
    assign_public_ip = true
  }

  metadata = {
    user_data = base64encode(<<-EOF
      #!/bin/bash
      # Update system
      yum update -y
      
      # Install PostgreSQL 15
      dnf install -y postgresql15-server postgresql15
      
      # Initialize PostgreSQL
      /usr/pgsql-15/bin/postgresql-15-setup initdb
      
      # Start and enable PostgreSQL
      systemctl enable postgresql-15
      systemctl start postgresql-15
      
      # Set password for postgres user
      sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD '${random_password.db_password.result}';"
      
      # Create database
      sudo -u postgres psql -c "CREATE DATABASE societyapp;"
      
      # Configure PostgreSQL to accept connections
      # Update pg_hba.conf
      echo "host    all             all             0.0.0.0/0               md5" >> /var/lib/pgsql/15/data/pg_hba.conf
      echo "host    all             all             ::/0                    md5" >> /var/lib/pgsql/15/data/pg_hba.conf
      
      # Update postgresql.conf to listen on all interfaces
      sed -i "s/#listen_addresses = 'localhost'/listen_addresses = '*'/" /var/lib/pgsql/15/data/postgresql.conf
      
      # Restart PostgreSQL
      systemctl restart postgresql-15
      
      # Configure firewall (if firewalld is installed)
      if command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-port=5432/tcp
        firewall-cmd --reload
      fi
    EOF
    )
  }

  depends_on = [oci_core_subnet.backend_public_subnet]
}

# Container Instance for Backend
resource "oci_container_instances_container_instance" "backend_instance" {
  compartment_id            = var.my_compartment_id
  display_name              = "societyapp-backend"
  availability_domain       = data.oci_identity_availability_domains.ads.availability_domains[0].name
  shape                     = "CI.Standard.E4.Flex"
  shape_config {
    ocpus         = 1
    memory_in_gbs = 2
  }

  # Container configuration
  containers {
    display_name = "backend"
    image_url    = "${var.region}.ocir.io/${data.oci_objectstorage_namespace.user_namespace.namespace}/${oci_artifacts_container_repository.backend_repository.display_name}:latest"
    
    environment_variables = {
      # Database URL - will be constructed from connection strings
      # Note: You may need to manually adjust the connection string format
      # For Autonomous PostgreSQL, format is: postgresql://ADMIN:password@hostname:5432/societyapp?sslmode=require
      DATABASE_URL        = "postgresql://postgres:${random_password.db_password.result}@${oci_core_instance.postgres_db.public_ip}:5432/societyapp"
      SECRET_KEY          = var.secret_key
      RAZORPAY_KEY_ID     = var.razorpay_key_id
      RAZORPAY_KEY_SECRET = var.razorpay_key_secret
      GOOGLE_CLIENT_ID    = var.google_client_id
      GOOGLE_CLIENT_SECRET = var.google_client_secret
    }
    
    resource_config {
      vcpus_limit         = 1
      memory_limit_in_gbs = 2
    }
  }

  # Network configuration
  vnics {
    subnet_id              = oci_core_subnet.backend_public_subnet.id
    is_public_ip_assigned  = true
    skip_source_dest_check = false
  }
  
  depends_on = [oci_core_subnet.backend_public_subnet]

  # Container restart policy
  container_restart_policy = "ALWAYS"
}

# Outputs for Backend
# Note: Public IP will be available after container instance is created
# You can get it using: oci container-instances container-instance get --container-instance-id <id> --query "data.vnics[0].public-ip"
output "backend_instance_id" {
  value       = oci_container_instances_container_instance.backend_instance.id
  description = "Container Instance ID - use this to get the public IP"
}

output "backend_url_note" {
  value       = "After deployment, get public IP using: oci container-instances container-instance get --container-instance-id ${oci_container_instances_container_instance.backend_instance.id} --query 'data.vnics[0].\"public-ip\"'"
  description = "Instructions to get backend URL"
}

output "database_connection_info" {
  value = {
    host     = oci_core_instance.postgres_db.public_ip
    port     = "5432"
    database = "societyapp"
    username = "postgres"
  }
  sensitive = true
  description = "PostgreSQL database connection information"
}

output "database_url" {
  value       = "postgresql://postgres:${random_password.db_password.result}@${oci_core_instance.postgres_db.public_ip}:5432/societyapp"
  sensitive   = true
  description = "Full PostgreSQL connection string"
}