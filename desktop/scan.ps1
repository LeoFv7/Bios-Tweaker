# Windows PowerShell 5.1. All queries are read-only. Do not collect serial numbers.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer, Product, Version
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1 Manufacturer, SMBIOSBIOSVersion, ReleaseDate
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name, Manufacturer, NumberOfCores, NumberOfLogicalProcessors, Stepping, SocketDesignation, ProcessorId
$computer = Get-CimInstance Win32_ComputerSystem
$enclosure = @(Get-CimInstance Win32_SystemEnclosure | ForEach-Object { $_.ChassisTypes })
$memory = @(Get-CimInstance Win32_PhysicalMemory | Select-Object DeviceLocator, Manufacturer, PartNumber, Capacity, SMBIOSMemoryType, ConfiguredClockSpeed)
$graphics = @(Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, AdapterCompatibility)
$bridge = @(Get-CimInstance Win32_PnPEntity -Filter "PNPClass='System'" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match 'LPC|SMBus|Chipset|ISA Bridge|eSPI' } |
    Select-Object -First 12 Name, HardwareID)
$boot = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().ToString('o')
$firmware = (Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control' -Name PEFirmwareType -ErrorAction SilentlyContinue).PEFirmwareType
if (!$firmware) {
    try { $firmware = [int](Get-ComputerInfo -Property BiosFirmwareType).BiosFirmwareType } catch { $firmware = 0 }
}
$provider = 'No matching provider'
$attributes = @()
# Read only enumerations used by the catalog. Password and security classes are excluded.
$names = '^(IntelTurboBoost|TurboMode|Turbo Boost|Intel\(R\) Turbo Boost Technology|Intel Speed Shift Technology|IntelSpeedShift|HyperThreading|Hyper-Threading|Core Performance Boost|CPPC|CPPC Preferred Cores|Above 4G Decoding|Resizable BAR|Re-Size BAR Support|XMP|EXPO|SMT|CStatesCtrl)$'
try {
    if ($computer.Manufacturer -match 'Dell') {
        $provider = 'Dell BIOS attributes'
        $attributes = @(Get-CimInstance -Namespace 'root\dcim\sysman\biosattributes' -ClassName EnumerationAttribute |
            Where-Object { $_.AttributeName -match $names } |
            ForEach-Object { @{ name=$_.AttributeName; value=$_.CurrentValue; choices=@($_.PossibleValue) } })
    } elseif ($computer.Manufacturer -match 'HP|Hewlett-Packard') {
        $provider = 'HP Instrumented BIOS'
        $attributes = @(Get-CimInstance -Namespace 'root\HP\InstrumentedBIOS' -ClassName HP_BIOSEnumeration |
            Where-Object { $_.Name -match $names } |
            ForEach-Object { @{ name=$_.Name; value=$_.CurrentValue; choices=@($_.PossibleValues) } })
    } elseif ($computer.Manufacturer -match 'Lenovo') {
        $provider = 'Lenovo BIOS settings'
        $attributes = @(Get-CimInstance -Namespace 'root\wmi' -ClassName Lenovo_BiosSetting |
            ForEach-Object {
                $parts = ($_.CurrentSetting -split ';')[0] -split ',', 2
                if ($parts.Count -eq 2 -and $parts[0] -match $names) {
                    @{name=$parts[0]; value=$parts[1]; choices=@()}
                }
            })
    }
} catch { $provider += ' unavailable' }
@{
    board=$board; bios=$bios; cpu=$cpu; memory=$memory; graphics=$graphics; bridges=$bridge
    enclosure=$enclosure; type=$computer.PCSystemType; vendor=$computer.Manufacturer
    model=$computer.Model; boot=$boot; firmware=$firmware; provider=$provider; attributes=$attributes
} | ConvertTo-Json -Depth 6 -Compress
